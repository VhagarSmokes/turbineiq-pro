"""Workbook export generated in memory for one recorded or hypothetical case."""
from io import BytesIO
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Font, PatternFill

from .analysis import d, features, GASES, MODEL_HASH, outside, score, study


def workbook(values):
    estimate = score(values)
    inputs = features(values)
    idx = next((i for i, s in enumerate(d['samples']) if s[:9] == values), None)
    book = Workbook()
    book.remove(book.active)

    def sheet(name, headings, widths, lines):
        ws = book.create_sheet(name)
        ws.sheet_view.showGridLines = False
        ws.freeze_panes = 'B2'
        ws.append(headings)
        for line in lines:
            ws.append(line)
        for cell, width in zip(ws[1], widths):
            ws.column_dimensions[cell.column_letter].width = width
        for i, line in enumerate(ws.rows):
            ws.row_dimensions[i+1].height = 28 if i == 0 else 24
            for cell in line:
                cell.font = Font(name='Calibri', size=11, bold=i == 0 or cell.column == 1,
                                 color='FFFFFF' if not i else '142638')
                cell.alignment = Alignment(vertical='center', indent=1)
                cell.fill = PatternFill('solid', fgColor='142638' if not i else
                                        ('E8F2F8' if i % 2 else 'F7FBFF'))
                if isinstance(cell.value, float):
                    cell.number_format = '#,##0.000'
        return ws

    overview = sheet('Scenario', ['Gas', 'Predicted mg/m³', 'Measured mg/m³', 'Error mg/m³'],
                     [21, 24, 24, 23],
                     [[k, estimate[k], d[k]['actual'][idx] if idx is not None else None,
                       f'=B{r}-C{r}' if idx is not None else None] for r, k in enumerate(GASES, 2)])
    chart = BarChart()
    chart.type = 'col'
    chart.title = 'XGBoost • Case '+str(idx+1) if idx is not None else 'XGBoost • Hypothetical input'
    chart.y_axis.title = 'mg/m³'
    chart.add_data(Reference(overview, min_col=2, max_col=3 if idx is not None else 2,
                             min_row=1, max_row=3), titles_from_data=True)
    chart.set_categories(Reference(overview, min_col=1, min_row=2, max_row=3))
    for series, col in zip(chart.series, ('EA7A3C', '358BC2')):
        series.graphicalProperties.solidFill = col
    overview.add_chart(chart, 'A6')
    units = ['°C','mbar','%','mbar','mbar','°C','°C','MWh','mbar','K']
    sheet('Inputs', ['Feature', 'Value', 'Unit', 'Train min', 'Train max', 'Screen'],
          [23, 18, 13, 17, 17, 20],
          [[k, inputs[i], units[i], *d['bounds'][i], 'Outside' if k in outside(values) else 'In range']
            for i,k in enumerate(d['features'])])
    sheet('Validation', ['2015 test year', 'Gas', 'MAE mg/m³', 'RMSE mg/m³', 'R²'],
          [23, 15, 17, 18, 16],
          [[label, k, *d[k][key]] for k in GASES for key, label in
           [('metrics','XGBoost'), ('baseline','Linear regression')]])
    if idx is not None:
        sheet('Attribution', ['SHAP term', 'CO mg/m³', 'NOx mg/m³'], [25,20,20],
              [['Baseline', d['CO']['base'], d['NOX']['base']]] +
              [[key, *[d[k]['effects'][idx][j] for k in GASES]]
               for j,key in enumerate(d['features'])])
    sheet('Notes', ['TurbineIQ Pro', 'Interpretation'], [24,102], [
          ['Scope','Research only. No fault diagnosis, regulatory check or operating instruction.'],
          ['Range','Each sensor is screened separately. Their combination may still be unrealistic.'],
          ['Case', 'Recorded case '+str(idx+1) if idx is not None else
              'Edited inputs have no corresponding measured values or SHAP records.'],
          ['Error','Prediction minus measurement. SHAP describes the model and cannot establish cause.'],
          ['Training', '2011–2014. The 2015 holdout has previously been examined.'],
          ['Dataset','UCI Gas Turbine CO and NOx Emission Data Set (2019) • doi.org/10.24432/C5WC95'],
          ['License','CC BY 4.0 • Adapted findings, calculations and selection of records.'],
          ['Model SHA-256',MODEL_HASH]])
    output = BytesIO()
    book.save(output)
    return output.getvalue()
