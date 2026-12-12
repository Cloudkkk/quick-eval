const fs = require("fs"),
  esbuild = require("esbuild");
let src = fs.readFileSync("game.js", "utf8");
src = src
  .replace(
    /const renderer\s*=\s*new T.WebGLRenderer\([\s\S]*?\}\);?/,
    "const renderer={shadowMap:{},setPixelRatio(){},setSize(){},render(){}};",
  )
  .replace(/backdrop\(W,\s*H,\s*cx,\s*cy,\s*R\)/, "");
src += `
function check(test,msg){if(!test)throw Error(msg);console.log('PASS',msg)}
function step(n){
 for(let i=0;i<n&&state==='play';i++){move(.016);if(!(i%4)) display(i*.016,.016)}
}
display(0,.016)
start()
step(70)
check(score===1&&size===Math.round(path.getLength()/(STEP*gap))+2,'First pickup and growth')
check(Math.abs(normal.length()-1)<.000001,'Unit sphere')
route(2);step(2);check(dir===0,'No U-turn')
route(1);step(22);route(2);step(22);route(3);step(32)
check(state==='over','Self collision')
home();start();step(4000)
check(state==='play','World traversal')
check(normal.clone().applyQuaternion(world.quaternion).distanceTo(Z)<.13,'Camera follows head')
check(trail.length===size*gap+1,'Trail length')
console.log('final',score,size,trail.length,props.length)
`;
const d = esbuild.buildSync({
  stdin: { contents: src, resolveDir: process.cwd() },
  platform: "node",
  bundle: true,
  write: false,
}).outputFiles[0].text;
let item = {
  createElement() {
    return item;
  },
  style: {},
  append() {},
  textContent: "",
  innerHTML: "",
  querySelectorAll() {
    return [];
  },
  classList: { add() {}, remove() {} },
  setAttribute() {},
  focus() {},
  addEventListener() {},
  getContext() {
    return {};
  },
  getBoundingClientRect() {
    return { height: 42 };
  },
};
Object.assign(globalThis, {
  window: item,
  document: {
    ...item,
    querySelector() {
      return item;
    },
  },
  addEventListener() {},
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  requestAnimationFrame() {},
});
new Function(d)();
