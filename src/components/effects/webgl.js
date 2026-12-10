// src/components/effects/webgl.js
// Tiny shared WebGL helpers for the effects (kept separate so lazy chunks stay lazy).

const compile = (gl, type, src) => {
	const s = gl.createShader(type);
	gl.shaderSource(s, src);
	gl.compileShader(s);
	if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
	return s;
};

// Compiles, links and binds a program; returns it with its uniform locations by name.
export const createProgram = (gl, vert, frag, uniformNames) => {
	const prog = gl.createProgram();
	gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vert));
	gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag));
	gl.linkProgram(prog);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
	gl.useProgram(prog);
	const uniforms = {};
	uniformNames.forEach((n) => { uniforms[n] = gl.getUniformLocation(prog, n); });
	return { prog, uniforms };
};

// Uploads a static float attribute and points `name` at it.
export const bindAttribute = (gl, prog, name, data, size) => {
	const buf = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buf);
	gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
	const loc = gl.getAttribLocation(prog, name);
	gl.enableVertexAttribArray(loc);
	gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
};
