import { memo } from 'react';

function ridge(heights: number[]) {
  let path = 'M0 144';
  for (let x = 0; x < 320; x += 2) {
    const pos = x / 320 * (heights.length - 1);
    const i = Math.floor(pos);
    const y = heights[i] + (pos - i) * (heights[i+1] - heights[i]);
    path += `V${Math.round(y + Math.sin(5*x))}h2`;
  }
  return path + 'V144Z';
}

// Keep the valley clear behind the controls, even in the narrow layout.
export const Valley = memo(function Valley() {
  return (
    <svg className="valley" viewBox="0 0 320 144" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
      <defs>
        <path id="pine" d="M0 0h1v3h1v3h1v2h1v2H2v2h2v2h1v2h1v1H3v2h2v2h2v2h1v2H1v4h-2v-4h-7v-2h1v-2h2v-2h2v-2h-3v-1h1v-2h1v-2h2v-2h-2V8h1V6h1V3h1V0Z"/>
        <path id="cloud" d="M0 8h4V6h5V3h4V1h8v2h3v2h2V4h6v2h4v2h6v2H0Z"/>
      </defs>
      <path fill="#1f244a" d="M0 60H320V144H0Z"/>
      <path fill="#292b59" d="M0 77H320V144H0Z"/>
      <path fill="#37316a" d="M0 90H320V144H0Z"/>
      <path fill="#4c3c7c" d="M0 101H320V144H0Z"/>
      <path fill="#755191" d="M0 112H320V144H0Z"/>
      <g className="clouds" fill="#323765">
        <use href="#cloud" x="16" y="39"/><use href="#cloud" x="279" y="53"/>
        <use href="#cloud" x="-18" y="63"/><use href="#cloud" x="245" y="69"/>
      </g>
      <path fill="#383665" d={ridge([72,87,77,91,98,95,109,116,119,113,101,104,92,78,91,72,63])}/>
      <path fill="#272958" d={ridge([68,81,95,89,97,115,110,118,126,121,116,110,103,101,86,94,79])}/>
      {[0,1,2].map(layer => (
        <g key={layer} fill={['#202447','#151b39','#0c122b'][layer]}>
          {Array.from({length: 68}, (_,i) => {
            const x = i*5 - layer;
            const edge = Math.pow(Math.abs(x-160)/160, 3);
            const scale = .3 + (layer+1)*(.13+edge*.52)*(.6+.5*Math.cos(i*12.96+layer));
            const base = 138 + layer*8 - edge*27 + 3*Math.sin(i*.3);
            return <use key={i} href="#pine" transform={`translate(${x} ${Math.round(base-scale*28)}) scale(${scale})`}/>;
          })}
          <path d={ridge([108,123,128,131,133,130,129,119,109].map(y => y+layer*7))}/>
        </g>
      ))}
    </svg>
  );
});
