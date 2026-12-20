const NS='http://www.w3.org/2000/svg';
function svgNode(tag, attributes, text='') {
    const node=document.createElementNS(NS,tag);
    for(const [name,value] of Object.entries(attributes))node.setAttribute(name,String(value));
    node.textContent=text;return node;
}
export function roadmapConnections(nodes, selected, titles, choose) {
    const current=nodes.find(node=>node.id===selected);
    const previous=current.requires;
    const following=nodes.filter(node=>node.requires.includes(selected)).map(node=>node.id);
    const height=Math.max(160,Math.max(previous.length,following.length)*70+30);
    const svg=svgNode('svg',{viewBox:`0 0 820 ${height}`,role:'group','aria-label':'Связи выбранной технологии',class:'roadmap-connections'});
    const center=height/2;
    const position=(index,total)=>center+(index-(total-1)/2)*70;
    function connection(x1,y1,x2,y2,color) {
        svg.append(svgNode('path',{d:`M${x1} ${y1} C${(x1+x2)/2} ${y1}, ${(x1+x2)/2} ${y2}, ${x2} ${y2}`,fill:'none',stroke:color,'stroke-width':2}));
    }
    previous.forEach((id,i)=>connection(230,position(i,previous.length),300,center,'var(--warning)'));
    following.forEach((id,i)=>connection(520,center,590,position(i,following.length),'var(--success)'));
    function box(id,x,y,color) {
        const link=svgNode('a',{href:`?topic=${id}`,'aria-label':`Выбрать ${titles[id]}`});
        link.append(svgNode('rect',{x,y:y-24,width:220,height:48,rx:6,fill:'var(--surface)',stroke:color,'stroke-width':2}));
        link.append(svgNode('text',{x:x+110,y:y+5,'text-anchor':'middle',fill:'var(--text)','font-size':14},titles[id]));
        link.addEventListener('click',event=>{event.preventDefault();choose(id);});svg.append(link);
    }
    previous.forEach((id,i)=>box(id,10,position(i,previous.length),'var(--warning)'));
    following.forEach((id,i)=>box(id,590,position(i,following.length),'var(--success)'));
    box(selected,300,center,'var(--accent)');
    return svg;
}
