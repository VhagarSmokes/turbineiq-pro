"""Local FastAPI service. Static dashboard works independently without this service."""
from contextlib import asynccontextmanager
import logging
import os
from secrets import compare_digest
from time import perf_counter
from typing import Annotated

from fastapi import Body, Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import Field
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.analysis import (Cycle, Finance, StrictParameters, SensorList, MODEL_HASH,
                              PUBLIC, d, outside, score, study, summarize_csv)
from backend.storage import Run, engine, migrate, session
from backend.workbook import workbook

log = logging.getLogger('uvicorn.error')
DB = Annotated[Session, Depends(session)]
TOKEN = os.getenv('TURBINEIQ_API_KEY', '')
LOCAL_HOSTS = {'localhost', '127.0.0.1', '::1'}


@asynccontextmanager
async def lifespan(app):
    if os.getenv('TURBINEIQ_MIGRATE', '1') == '1':
        migrate(engine)
    yield
    engine.dispose()


app = FastAPI(title='TurbineIQ Pro', version='2.0', lifespan=lifespan,
              description='Nine values in AT, AP, AH, AFDP, GTEP, TIT, TAT, TEY, CDP order. '
                          'Estimates use mg/m³. This local research service is for one operator.')


@app.middleware('http')
async def checks(request: Request, call_next):
    start = perf_counter()
    # The local listener binds loopback. Stop browser requests from foreign origins.
    if not TOKEN and request.url.hostname not in LOCAL_HOSTS:
        return JSONResponse({'detail': 'Local hosts only.'}, 403)
    if request.method not in {'GET', 'HEAD'}:
        origin = request.headers.get('origin')
        if origin and origin != f"{request.url.scheme}://{request.url.netloc}":
            return JSONResponse({'detail': 'Same-origin requests only.'}, 403)
        if request.method in ('POST','PATCH','PUT'):
            limit = 5_000_000 if request.url.path == '/datasets' else 16_384
            try:
                size = int(request.headers.get('content-length', '-1'))
            except ValueError:
                size = -1
            if size < 0 or 'transfer-encoding' in request.headers:
                return JSONResponse({'detail':'Known request size required.'},411)
            if size > limit:
                return JSONResponse({'detail': f'Body exceeds {limit} bytes.'}, 413)
    if TOKEN and request.url.path != '/health':
        given = request.headers.get('x-api-key','')
        if not compare_digest(given.encode(), TOKEN.encode()):
            return JSONResponse({'detail':'API key required.'}, 401)
    response = await call_next(request)
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['Cache-Control'] = 'no-store'
    log.info('TurbineIQ %s %s elapsed_ms=%.1f', request.method, response.status_code,
             (perf_counter()-start)*1000)
    return response


@app.exception_handler(RequestValidationError)
async def validation_failure(request, exc):
    return JSONResponse({'detail': [{'field':list(e['loc']), 'message':e['msg']}
                                     for e in exc.errors()[:12]]}, 422)


@app.exception_handler(SQLAlchemyError)
async def storage_failure(request, exc):
    log.error('Database operation failed (%s)',type(exc).__name__)
    return JSONResponse({'detail':'Database unavailable. Check service and migrations.'},503)


@app.get('/health')
def health(db: DB):
    db.execute(select(Run.id).limit(1))
    return dict(status='ok', storage=engine.dialect.name)


@app.post('/predict')
def predict(values: SensorList, db: DB):
    """Score and persist one scenario. Values outside training bounds are marked."""
    result = score(values)
    row = Run(sensors=values, estimates=result, model_hash=MODEL_HASH)
    db.add(row)
    db.commit()
    return dict(**result, id=row.id, outside=outside(values))


@app.get('/runs')
def history(db: DB, limit: int=Query(25, ge=1, le=100), offset: int=Query(0, ge=0, le=10**7)):
    stmt = select(Run).order_by(Run.id.desc()).limit(limit).offset(offset)
    return [row.output() for row in db.scalars(stmt)]


def lookup(number, db):
    run = db.get(Run, number) if 0 < number < 2**31 else None
    if run is None:
        raise HTTPException(404, 'Scenario not found.')
    return run


@app.get('/runs/{number}')
def read(number: int, db: DB):
    return lookup(number, db).output()


class Label(StrictParameters):
    label: str = Field(max_length=80, pattern=r'^[\p{L}\p{N} _.,()–-]*$')


@app.patch('/runs/{number}')
def rename(number: int, label: Label, db: DB):
    row = lookup(number, db)
    row.label = label.label.strip()
    db.commit()
    return row.output()


@app.delete('/runs/{number}', status_code=204)
def remove(number: int, db: DB):
    db.delete(lookup(number, db))
    db.commit()
    return Response(status_code=204)


@app.post('/datasets')
def dataset(payload: Annotated[bytes, Body(media_type='text/csv')], request: Request):
    """Raw UTF-8 CSV, 5 MB and 50,000 records maximum. Does not persist uploads."""
    if request.headers.get('content-type','').split(';')[0].strip().lower() != 'text/csv':
        raise HTTPException(415, 'Send raw text/csv.')
    return summarize_csv(payload)


@app.post('/report.xlsx')
def export(values: SensorList):
    return Response(workbook(values),
        media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        headers={'Content-Disposition':'attachment; filename="TurbineIQ.xlsx"'})


@app.get('/metrics')
def metrics():
    return dict(train=d['train'], test=d['test'], model_hash=MODEL_HASH,
                demo={key:d[key]['metrics'] for key in ('CO','NOX')},
                benchmark={key:study[key]['models'] for key in ('CO','NOX') if key in study})


@app.get('/anomalies')
def anomalies():
    return dict(flagged=d['flags'], total=d['test'], cases=study.get('anomalies',
                [dict(flag=flag) for flag in d['alerts']]))


@app.post('/thermo')
def cycle(parameters: Cycle):
    return parameters.compute()


@app.post('/finance')
def business(parameters: Finance):
    return parameters.compute()


app.mount('/', StaticFiles(directory=PUBLIC, html=True))
