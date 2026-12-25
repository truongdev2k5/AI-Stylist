import type {Patch} from './mesh';
// GPU rasterization uses shared triangle edges without clip overlaps or alpha seams.
export class ClothRenderer {
 readonly canvas=document.createElement('canvas');
 private gl:WebGLRenderingContext;
 private program:WebGLProgram;
 private buffer:WebGLBuffer;
  private textures=new Map<HTMLCanvasElement,WebGLTexture>();
 constructor(){
  const gl=this.canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
  if(!gl)throw Error('Trình duyệt cần WebGL để hiển thị lưới áo.');this.gl=gl;
  const shader=(type:number,source:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)??'Shader');return s;};
  const program=gl.createProgram()!;
  gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 pos;attribute vec2 uv;varying vec2 tex;void main(){gl_Position=vec4(pos,0.,1.);tex=uv;}'));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 tex;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,tex);}'));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL link');this.program=program;
  this.buffer=gl.createBuffer()!;
 }
 render(image:HTMLCanvasElement,mesh:Patch[],width:number,height:number){
  const gl=this.gl;if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
  gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(this.program);
  let texture=this.textures.get(image);
  const fresh=!texture;if(!texture){
   while(this.textures.size>=4){const entry=this.textures.entries().next().value!;gl.deleteTexture(entry[1]);this.textures.delete(entry[0]);}
   texture=gl.createTexture()!;this.textures.set(image,texture);
  }
  gl.bindTexture(gl.TEXTURE_2D,texture);
  if(fresh){
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  const vertices=new Float32Array(mesh.length*6*4);let at=0;
  for(const p of mesh)for(const i of [0,1,2,0,2,3]){vertices[at++]=p.dst[i].x/width*2-1;vertices[at++]=1-p.dst[i].y/height*2;vertices[at++]=p.src[i].x/image.width;vertices[at++]=p.src[i].y/image.height;}
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
  for(const [name,offset] of [['pos',0],['uv',8]] as const){const loc=gl.getAttribLocation(this.program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,16,offset);}
  gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,mesh.length*6);
  return this.canvas;
 }
 dispose(){this.gl.deleteBuffer(this.buffer);for(const texture of this.textures.values())this.gl.deleteTexture(texture);this.textures.clear();this.gl.deleteProgram(this.program);this.gl.getExtension('WEBGL_lose_context')?.loseContext();}
}
