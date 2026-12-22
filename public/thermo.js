/* Air-standard Brayton teaching model. Run node verification/thermo.test.js
   for independent design-point, grid and limiting-case checks. */
(function(scope){
  "use strict";
  const cp=1.005, gamma=1.4, R=cp*(gamma-1)/gamma, p1=101.325;
  const fields=[
    ['rp','Compressor pressure ratio','×',2,35,.1,10],
    ['t1','Inlet air temperature','K',250,335,1,300],
    ['t3','Turbine inlet temperature','K',1000,1750,1,1400],
    ['eta_c','Compressor efficiency','%',70,100,1,84],
    ['eta_t','Turbine efficiency','%',70,100,1,88]
  ];
  const base={rp:10,t1:300,t3:1400,eta_c:.84,eta_t:.88};
  function cycle({rp,t1,t3,eta_c,eta_t},compact=false){
    if(![rp,t1,t3,eta_c,eta_t].every(Number.isFinite)||rp<=1||t1<=0||t3<=t1||Math.min(eta_c,eta_t)<=0||Math.max(eta_c,eta_t)>1)throw new RangeError('Check temperatures, pressure ratio and component efficiencies.');
    const a=rp**((gamma-1)/gamma), t2=t1*(1+(a-1)/eta_c), t4=t3*(1-eta_t*(1-1/a));
    const wc=cp*(t2-t1), wt=cp*(t3-t4), net=wt-wc, qin=cp*(t3-t2), qout=cp*(t4-t1);
    if(qin<=0)throw new RangeError('Heat input must be positive. The compressor outlet has reached the selected turbine inlet temperature.');
    if(compact)return {rp,t1,t2,t3,t4,eta_c,eta_t,wc,wt,net,qin,qout,efficiency:net/qin,bwr:wc/wt};
    const state=(t,p)=>({t,p,v:R*t/p,s:cp*Math.log(t/t1)-R*Math.log(p/p1)});
    const states=[state(t1,p1),state(t2,p1*rp),state(t3,p1*rp),state(t4,p1)];
    // Isobars for heat transfer. Interpolate adiabatic paths in log(p), log(T).
    const arcs=states.map((u,i)=>{
      const v=states[(i+1)%4];
      return Array.from({length:33},(_,j)=>state(u.t*(v.t/u.t)**(j/32),u.p*(v.p/u.p)**(j/32)));
    });
    return {rp,t1,t2,t3,t4,eta_c,eta_t,wc,wt,net,qin,qout,efficiency:net/qin,bwr:wc/wt,states,arcs};
  }
  scope.thermoCycle=cycle;
  const el=id=>document.getElementById(id), f=(v,n=1)=>v.toFixed(n), percent=v=>f(v*100)+'%';
  let summary='Select valid cycle parameters.',last=null;
  scope.thermoSummary=()=>summary;
  scope.thermoState=()=>last;
  const colour=['var(--blue)','var(--orange)','var(--mint)','var(--soft)'];
  const labels=['Inlet','After compression','After heating','After expansion'];
  const text=(x,y,t,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+t+'</text>';
  function axes(xmin,xmax,ymin,ymax,xlabel,ylabel,decimals=2){
    const x=v=>58+343*(v-xmin)/(xmax-xmin),y=v=>194-158*(v-ymin)/(ymax-ymin);
    let h='<svg class="tc-plot" viewBox="0 0 428 242" role="img" aria-label="'+ylabel+' against '+xlabel+'">'+text(9,15,ylabel,'start')+text(229,236,xlabel);
    for(let i=0;i<=4;i++){
      const a=xmin+(xmax-xmin)*i/4,b=ymin+(ymax-ymin)*i/4;
      h+='<path stroke="var(--edge)" fill="none" d="M58 '+y(b)+'h343 M'+x(a)+' 36V194"/>'+text(x(a),212,f(a,decimals))+text(49,y(b)+4,f(b,0),'end');
    }
    const line=(arr,c,dash=false)=>'<polyline points="'+arr.map(([a,b])=>f(x(a))+','+f(y(b))).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" '+(dash?'stroke-dasharray="5 4"':'')+'/>';
    return {h,x,y,line};
  }
  function diagram(m,isTS){
    const u=isTS?'s':'v',v=isTS?'t':'p';
    const bound=key=>Math.max(...m.states.map(s=>s[key]))*1.1;
    const g=axes(0,bound(u),0,bound(v),isTS?'Relative entropy · kJ/(kg K)':'Specific volume · m³/kg',isTS?'Temperature · K':'Absolute pressure · kPa');
    let h=g.h;
    m.arcs.forEach((arc,i)=>{h+=g.line(arc.map(s=>[s[u],s[v]]),colour[i])});
    m.states.forEach((s,i)=>{
      const x=g.x(s[u]),y=g.y(s[v]);
      const dx=isTS?(i<2?-11:10):[10,-11,10,-11][i];
      const dy=isTS?(i===0?12:-8):[14,-7,-7,-9][i];
      h+='<g><title>'+(i+1)+' · '+labels[i]+' · '+f(s.t)+' K · '+f(s.p)+' kPa</title><circle cx="'+x+'" cy="'+y+'" r="4" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>'+text(x+dx,y+dy,i+1)+'</g>';
    });
    return h+'</svg>';
  }
  function sweep(m){
    const pts=[];
    for(let j=0;j<=330;j++){
      try{
        const p=cycle({...m,rp:2+j/10});
        if(p.net>0)pts.push(p);
      }catch{break}
    }
    if(!pts.length)return '';
    const top=pts.reduce((a,b)=>a.net>b.net?a:b),eff=pts.reduce((a,b)=>a.efficiency>b.efficiency?a:b);
    const g=axes(2,35,0,Math.ceil(top.net/50)*50,'Pressure ratio','Net work · kJ/kg',1);
    let h=g.h+g.line(pts.map(p=>[p.rp,p.net]),'var(--orange)');
    h+='<path d="M'+g.x(m.rp)+' 36V194" stroke-dasharray="4 3" stroke="var(--soft)"/><circle cx="'+g.x(m.rp)+'" cy="'+g.y(m.net)+'" r="5" fill="var(--ink)"/></svg>';
    return h+'<p>Highest net work on this grid is <b>'+f(top.net)+' kJ/kg at '+f(top.rp)+'×</b>. Highest efficiency is '+percent(eff.efficiency)+' at '+f(eff.rp)+'×. The dot marks your choice.</p><small>Pressure ratios 2–35 in steps of 0.1. Only heat engines producing positive work appear. All other inputs stay fixed.</small>';
  }
  function row(a,b){return '<div class="line tc-row"><span>'+a+'</span><b>'+b+'</b></div>'}
  function render(){
    const args={};
    for(const [key,label,unit,min,max] of fields){
      const input=el('tc-'+key),value=input.valueAsNumber;
      if(!input.validity.valid||!Number.isFinite(value)){
        invalid('Enter '+label.toLowerCase()+' between '+min+' and '+max+' '+unit+'.');return;
      }
      args[key]=unit==='%'?value/100:value;
    }
    let m;
    try{m=cycle(args)}catch(e){invalid(e.message);return}
    if(m.net<=0){invalid('No net power output. The compressor needs '+f(m.wc)+' kJ/kg and the turbine supplies '+f(m.wt)+' kJ/kg. Try a smaller pressure ratio or higher turbine inlet temperature.');return}
    last=m;scope.updatePlant?.();
    const ideal=cycle({...args,eta_c:1,eta_t:1});
    summary='Air-standard Brayton example at a pressure ratio of '+f(m.rp)+' and turbine inlet of '+m.t3+' K. Net work '+f(m.net)+' kJ/kg. Thermal efficiency '+percent(m.efficiency)+'. Ideal benchmark '+percent(ideal.efficiency)+'.';
    el('tc-more').hidden=false;
    el('tc-primary').innerHTML='<div class="kicker">CALCULATED &nbsp; / &nbsp; AIR STANDARD</div><div class="tc-summary"><div><small>Thermal efficiency</small><b>'+percent(m.efficiency)+'</b></div><div><small>Net work · kJ/kg</small><b>'+f(m.net)+'</b></div></div>'+
      '<div class="tc-split" title="Heat in equals net work plus heat rejected"><div style="width:'+percent(m.efficiency)+'"></div></div><div class="line tc-legend"><span>Net work '+percent(m.efficiency)+'</span><span>Heat rejected '+percent(m.qout/m.qin)+'</span></div>'+
      row('Heat supplied',f(m.qin)+' kJ/kg')+row('Heat rejected',f(m.qout)+' kJ/kg')+row('Compressor work in',f(m.wc)+' kJ/kg')+row('Turbine work out',f(m.wt)+' kJ/kg')+row('Back work ratio',percent(m.bwr))+
      '<p>The compressor uses '+percent(m.bwr)+' of the turbine’s work. With both component efficiencies at 100%, the same cycle would deliver '+f(ideal.net)+' kJ/kg at '+percent(ideal.efficiency)+' thermal efficiency.</p>';
    el('tc-ts').innerHTML=diagram(m,true);
    el('tc-pv').innerHTML=diagram(m,false);
    el('tc-table').innerHTML=m.states.map((s,i)=>'<tr><td>'+(i+1)+' · '+labels[i]+'</td><td>'+f(s.t)+'</td><td>'+f(s.p)+'</td><td>'+f(s.v,4)+'</td><td>'+f(s.s,4)+'</td></tr>').join('');
    el('tc-sweep').innerHTML=sweep(m);
    el('tc-math').innerHTML='<p>The current pressure ratio gives a = '+f(m.rp)+'<sup>2/7</sup> = '+f(m.rp**(2/7),4)+'. Component efficiencies enter as fractions.</p>'+
      '<ol><li>Compression · T₂ = T₁ [1 + (a − 1)/η<sub>c</sub>] = <b>'+f(m.t2,2)+' K</b></li>'+
      '<li>Heating · q<sub>in</sub> = c<sub>p</sub> (T₃ − T₂) = <b>'+f(m.qin,2)+' kJ/kg</b></li>'+
      '<li>Expansion · T₄ = T₃ [1 − η<sub>t</sub> (1 − 1/a)] = <b>'+f(m.t4,2)+' K</b></li>'+
      '<li>Rejection · q<sub>out</sub> = c<sub>p</sub> (T₄ − T₁) = <b>'+f(m.qout,2)+' kJ/kg</b></li></ol>'+
      '<p>w<sub>net</sub> = w<sub>t</sub> − w<sub>c</sub> = '+f(m.wt,2)+' − '+f(m.wc,2)+' ≈ '+f(m.net,2)+' kJ/kg</p>'+
      '<p>η = w<sub>net</sub> / q<sub>in</sub> = '+percent(m.efficiency)+' &nbsp; · &nbsp; Energy residual '+f(Math.abs(m.qin-m.qout-m.net),6)+' kJ/kg</p>';
  }
  function invalid(msg){
    last=null;scope.updatePlant?.();summary=msg;el('tc-more').hidden=true;el('tc-primary').innerHTML='<h3>Check the cycle</h3><p>'+msg+'</p>';
  }
  function reset(ideal){
    for(const [k,,,,,,v] of fields){
      if(!ideal||k.startsWith('eta_'))el('tc-'+k).value=el('tc-slider-'+k).value=ideal?100:v;
    }
    render();
  }
  function lab(){
    el('thermo').innerHTML='<div class="pageTitle"><div class="kicker">THERMODYNAMICS &nbsp; / &nbsp; HYPOTHETICAL CYCLE</div><h1>Where does the heat go?</h1><p>Follow one kilogram of air through a Brayton cycle. Raise the pressure ratio, then compare the extra turbine work with the extra cost of compressing the air.</p></div>'+
    '<div class="cols"><article><div class="line"><h2>Brayton cycle</h2><button id="tc-reset">Reset</button></div>'+
    fields.map(([key,label,unit,min,max,step,value])=>{
      const attrs=' min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"';
      return '<div class="tc-input"><div class="line"><label for="tc-'+key+'">'+label+' · '+unit+'</label><input id="tc-'+key+'" type="number" required'+attrs+'></div><input id="tc-slider-'+key+'" aria-label="Adjust '+label+'" type="range"'+attrs+'></div>';
    }).join('')+'<button id="tc-ideal">Set ideal efficiencies</button></article><article id="tc-primary" aria-live="polite"></article></div>'+
    '<div id="tc-more"><div class="sectionTitle"><div><h2>Four states, two views</h2><p>1 → 2 compress · 2 → 3 add heat · 3 → 4 expand · 4 → 1 reject heat</p></div></div>'+
    '<div class="cols"><article><h3>Temperature vs. entropy</h3><div id="tc-ts"></div></article><article><h3>Pressure vs. specific volume</h3><div id="tc-pv"></div></article></div>'+
    '<p class="note">Points are calculated states. Curves between compressor and turbine endpoints use log interpolation. For irreversible paths, area under a T–s curve does not give actual heat transfer.</p>'+
    '<details><summary>State table, constants and assumptions</summary><div class="tablewrap"><table><thead><tr><th>State</th><th>T · K</th><th>p · kPa</th><th>v · m³/kg</th><th>Δs · kJ/(kg K)</th></tr></thead><tbody id="tc-table"></tbody></table></div>'+
    '<p>Air is an ideal gas with constant specific heat c<sub>p</sub> = 1.005 kJ/(kg K), heat capacity ratio γ = 1.4, and gas constant R = c<sub>p</sub>(γ − 1)/γ. Pressure ratio r = p₂/p₁ with p₁ = p₄ = 101.325 kPa and p₂ = p₃.</p>'+
    '<p>Specific volume v = RT/p. Entropy change Δs = c<sub>p</sub> ln(T/T₁) − R ln(p/p₁). Compressor work w<sub>c</sub> = c<sub>p</sub>(T₂ − T₁). Turbine work w<sub>t</sub> = c<sub>p</sub>(T₃ − T₄). Back work ratio = w<sub>c</sub>/w<sub>t</sub>.</p>'+
    '<p>Adiabatic compressor and turbine with isentropic efficiencies η<sub>c</sub> and η<sub>t</sub>. Heating and rejection are at constant pressure. Fuel mass, duct losses, cooling bleed, velocity changes and generator losses are omitted. These results describe a simplified cycle, independent of the measured plant data.</p></details>'+
    '<div class="cols tc-bottom"><article><h3>Pressure ratio sensitivity</h3><div id="tc-sweep"></div></article><article><h3>Work through this case</h3><div id="tc-math"></div></article></div></div>';
    for(const [k] of fields){
      const num=el('tc-'+k),slider=el('tc-slider-'+k);
      num.oninput=()=>{if(num.validity.valid)slider.value=num.value;render()};
      slider.oninput=()=>{num.value=slider.value;render()};
    }
    el('tc-reset').onclick=()=>reset(false);el('tc-ideal').onclick=()=>reset(true);
    render();
  }
  function combustion(){
    const host=el('engineering');
    if(!host)return;
    const box=document.createElement('article');
    box.id='tc-comb';
    const sliders=[
      ['afr','Air per kg methane · kg',12,32,.01,21.45],
      ['spread','Hot zone width · relative %',15,60,1,35],
      ['peak','Assumed peak gas temperature · K',1300,2300,10,1900],
      ['speed','Mean axial speed · m/s',10,90,1,30]
    ];
    box.innerHTML='<div class="line"><h2>Mixing and heat transfer</h2><span class="unit">Illustration</span></div><p>Explore an ideal methane–air mixture and a chamber with a prescribed hot region. Change each assumption independently. The field is a sketch of temperature, with no numerical flow or chemistry solution.</p>'+
      '<div class="cols tc-bottom"><div>'+sliders.map(([k,name,min,max,step,value])=>'<div class="tc-input"><div class="line"><label for="tc-'+k+'">'+name+'</label><output id="tc-val-'+k+'">'+value+'</output></div><input id="tc-'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></div>').join('')+'<button id="tc-clear">Restore example</button></div>'+
      '<div><div class="tc-field"><canvas width="640" height="230" id="tc-canvas" role="img" aria-label="Illustrative hot region with stylized recirculation paths"></canvas>'+
      '<div class="line"><small>600 K</small><div class="tc-key"></div><small>2,300 K</small></div></div><small>Conceptual streamlines show how gas might loop back. Their paths are independent of the temperature field.</small><div id="tc-mix"></div></div></div>'+
      '<p id="tc-reason"></p><details><summary>What do these numbers mean?</summary><p>CH₄ + 2 (O₂ + 3.76 N₂) → CO₂ + 2 H₂O + 7.52 N₂. Using rounded molar masses, complete combustion needs 17.16 kg dry air per kg methane. Equivalence ratio φ is 17.16 divided by the actual air–fuel mass ratio. Values below 1 indicate excess air. Values above 1 indicate insufficient oxygen for complete combustion in this simplified mixture.</p>'+
      '<p>Transit time assumes plug flow over 0.90 m. A recirculation zone can retain some gas longer. Convective heat flux at the assumed peak is h (T<sub>gas</sub> − T<sub>wall</sub>), using an illustrative h of 200 W/(m² K) and a wall at 1,000 K. Radiation, cooling and wall conduction are omitted.</p>'+
      '<p>The coloured contours come from a Gaussian profile with a fixed 600 K background and an adjustable peak and width. The width parameter scales the radial decay relative to half the chamber height. Nothing here is coupled to the recorded emissions, cycle model or inferred operating limits.</p></details>';
    host.insertBefore(box,host.querySelector('.swirl')||null);
    function redraw(){
      const [afr,spread,peak,speed]=sliders.map(([key])=>{const x=el('tc-'+key).valueAsNumber;el('tc-val-'+key).textContent=x;return x});
      const phi=17.16/afr;
      el('tc-mix').innerHTML=row('Equivalence ratio φ',f(phi,3))+row('Transit time',f(900/speed)+' ms')+row('Peak convective heat flux',f(.2*(peak-1000),0)+' kW/m²');
      el('tc-reason').textContent=(Math.abs(phi-1)<1e-7?'Stoichiometric mixture. Oxygen matches the theoretical requirement.':phi<1?'Lean mixture. Extra air can dilute hot regions, but very cool regions may leave CO unoxidized.':'Rich mixture. Oxygen is limited and incomplete combustion can leave CO.')+' Both mixing and time at high temperature affect emissions. These controls cannot estimate a pollutant concentration.';
      const ctx=el('tc-canvas').getContext('2d');
      if(!ctx)return;
      const colours=[[16,40,73],[18,99,143],[47,166,169],[225,132,62],[248,80,36],[255,221,135]];
      const img=ctx.createImageData(640,230),pix=img.data;
      for(let j=0;j<115;j++)for(let i=0;i<640;i++){
        const x=i/640,y=1-j/115;
        const T=600+(peak-600)*Math.exp(-(((x-.36)/(x<.36?.18:.43))**2+(y/(spread*.01))**2));
        const normalized=Math.floor(30*(T-600)/1700)/6;
        const n=Math.min(4,Math.floor(normalized)),a=normalized-n;
        for(let k=0;k<4;k++){
          const val=k===3?255:colours[n][k]*(1-a)+colours[n+1][k]*a;
          pix[4*(640*j+i)+k]=pix[4*(640*(229-j)+i)+k]=val;
        }
      }
      ctx.putImageData(img,0,0);
      ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=1.6;
      for(let y of [0,230]){
        ctx.save();ctx.translate(0,y);if(y)ctx.scale(1,-1);
        ctx.stroke(new Path2D('M4 24 C150 24 242 60 340 48 S520 24 621 34 M607 27L621 34 607 39 M4 96C140 96 120 46 204 65S358 117 620 79 M608 75L620 79 608 87 M187 84 C162 97 312 112 292 98 S213 71 187 84 M202 76 L187 84 202 86'));
        ctx.restore();
      }
    }
    sliders.forEach(([k])=>el('tc-'+k).oninput=redraw);
    el('tc-clear').onclick=()=>{sliders.forEach(([k,,,,,v])=>el('tc-'+k).value=v);redraw()};
    redraw();
  }
  scope.initThermo=function(){lab();scope.mountPlant?.();if(!el('tc-comb'))combustion()};
})(typeof window!=='undefined'?window:module.exports);
