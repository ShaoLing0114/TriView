const mockElements = Object.create(null);
function mockEl(id) {
  return {id,width:18,height:18,open:false,value:'',style:{},innerHTML:'',parentNode:{},
    close(){this.open=false},showModal(){this.open=true},scrollIntoView(){},select(){},
    getContext(){return {createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),putImageData(){}}},
    querySelector(){return {}},setPointerCapture(){}};
}
const document={
  getElementById:id=>mockElements[id]??=mockEl(id),
  querySelector:s=>mockElements[s]??=mockEl(s)
};
const window={scrollTo(){}};
const localStorage={setItem(k,s){this[k]=s},getItem(k){return this[k]||null}};
const location={hash:'#T229',protocol:'https:',href:'https://example.invalid/repo/#T229'};
const confirm=()=>true;
