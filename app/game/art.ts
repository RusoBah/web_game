import type { Scene } from "@babylonjs/core/scene";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { Color3 as C } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { dirs, cell, rng, type MapData } from "./dungeon";
export { V, C };
export function art(s: Scene, m: MapData) {
  const random = rng(m.seed + m.floor);
  const materials = new Map<string, StandardMaterial>();
  function mat(hex: string) {
    if (!materials.has(hex)) {
      const a = new StandardMaterial(hex, s);
      a.specularColor = C.Black();
      if (hex.startsWith("!")) {
        a.disableLighting = true;
        a.emissiveColor = C.FromHexString(hex.slice(1));
        a.fogEnabled = false;
      } else a.diffuseColor = C.FromHexString(hex);
      materials.set(hex, a);
    }
    return materials.get(hex)!;
  }
  function box(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: string,
    round = false,
  ) {
    const mesh = round
      ? CreateSphere(
          "o",
          {
            segments: 3,
            diameterX: width,
            diameterY: height,
            diameterZ: depth,
          },
          s,
        )
      : CreateBox("b", { width, height, depth }, s);
    mesh.position.set(x, y, z);
    mesh.material = mat(color);
    mesh.receiveShadows = true;
    return mesh;
  }
  const stone = ["", "#81746a", "#526d70", "#928881", "#815152", "#544563"][
    m.floor
  ];
  const chunks = new Map<string, number[][]>();
  const base = VertexData.CreateBox({ size: 1 });
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    hex: string,
    shade = 1,
  ) {
    const id = Math.floor(x / 18) + "," + Math.floor(z / 18);
    if (!chunks.has(id)) chunks.set(id, [[], [], [], []]);
    const [pos, idx, nor, col] = chunks.get(id)!,
      offset = pos.length / 3,
      c = C.FromHexString(hex).scale(shade);
    for (let i = 0; i < base.positions!.length; i += 3) {
      pos.push(
        x + w * base.positions![i],
        y + h * base.positions![i + 1],
        z + d * base.positions![i + 2],
      );
      col.push(c.r, c.g, c.b, 1);
    }
    for (const i of Array.from(base.indices!)) idx.push(i + offset);
    nor.push(...Array.from(base.normals!));
  }
  for (const { x, z } of m.cells.values()) {
    block(x, -0.12, z, 3, 0.22, 3, "#282428");
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        block(
          x + a * 0.75,
          -0.049,
          z + b * 0.75,
          1.485,
          0.098,
          1.485,
          "#655850",
          0.65 + random() * 0.32,
        );
    block(x, 4.35, z, 3, 0.3, 3, "#282630");
    for (const d of dirs) {
      if (m.cells.has(cell(x + d.x, z + d.z))) continue;
      const X = x + d.x * 0.53,
        Z = z + d.z * 0.53;
      const slab = (
        offset: number,
        y: number,
        w: number,
        h: number,
        t: number,
        c: string,
        k = 1,
      ) =>
        block(
          X + (d.z ? offset : 0),
          y,
          Z + (d.x ? offset : 0),
          d.x ? t : w,
          h,
          d.x ? w : t,
          c,
          k,
        );
      slab(0, 2.1, 3, 4.2, 0.15, "#27232a");
      for (let j = 0; j < 7; j++) {
        const n = j % 2 ? 4 : 3;
        for (let i = 0; i < n; i++)
          slab(
            ((i + 0.5) * 3) / n - 1.5,
            j * 0.6 + 0.3,
            3 / n - 0.022,
            0.573,
            0.23 + random() * 0.08,
            stone,
            0.61 + random() * 0.44,
          );
      }
      if (random() < 0.37) slab(0, 3.8, 3, 0.46, 0.39, "#413839");
      slab(0, 0.15, 3, 0.3, 0.43, "#464042");
      if (m.floor === 5) slab(0, 3.54, 3, 0.035, 0.42, "#af212b");
    }
  }
  for (const { x, z } of m.rooms) {
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const X = x + a * 3.65,
          Z = z + b * 3.65;
        block(X, 2, Z, 0.6, 4, 0.6, stone);
        for (const y of [0.24, 3.9]) block(X, y, Z, 1, 0.48, 1, "#42383a");
        if (m.floor === 1)
          for (let i = -1; i <= 1; i++)
            block(X + i * 0.24, 2, Z, 0.065, 4, 0.07, "#201e20");
        if (m.floor >= 3)
          for (let i = 1; i <= 3; i++)
            block(X - a * i * 0.51, 3.12 + i * 0.26, Z, 0.58, 0.6, 0.56, stone);
        if (m.floor === 4) block(X, 2, Z, 0.64, 0.18, 0.64, "#ac3124");
        if (m.floor === 5)
          for (let j = 1; j < 8; j++)
            block(X + Math.sin(j) * 0.42, j * 0.5, Z, 0.75, 0.32, 0.75, stone);
      }
    if (m.floor === 2)
      box(x, 0.012, z, 5, 0.02, 3, "#263f4a", true).material!.alpha = 0.78;
  }
  const walls: Mesh[] = [];
  for (const [positions, indices, normals, colors] of chunks.values()) {
    const mesh = new Mesh("stone", s),
      data = new VertexData();
    Object.assign(data, { positions, indices, normals, colors });
    data.applyToMesh(mesh);
    mesh.material = mat("#ffffff");
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    walls.push(mesh);
  }
  const sky = new HemisphericLight("moon", new V(0.2, 1, -0.3), s);
  sky.diffuse = new C(0.64, 0.76, 1);
  sky.intensity = 0.49;
  sky.groundColor = new C(0.24, 0.25, 0.35);
  function light() {
    const l = new PointLight("ember", new V(), s);
    l.diffuse = new C(1, 0.49, 0.18);
    l.range = 10;
    return l;
  }
  const flame = new ShaderMaterial(
    "fire",
    s,
    {
      vertexSource: `
 precision highp float;attribute vec3 position; uniform mat4 worldViewProjection;uniform float time;varying float h;
 void main(){vec3 p=position;h=p.y+.5;p.xz*=1.1-.68*h;p.x+=.24*sin(time*6.+p.y*4.)*h*h;p.y+=.09*sin(time*11.)*h;gl_Position=worldViewProjection*vec4(p,1.);}`,
      fragmentSource: `precision highp float;varying float h;void main(){gl_FragColor=vec4(1.,.96-.82*h,.4*(1.-h),1.);}`,
    },
    { attributes: ["position"], uniforms: ["worldViewProjection", "time"] },
  );
  function fire(x: number, y: number, z: number, size = 1) {
    const f = box(x, y, z, 0.32, 0.69, 0.32, "#ff912a", true);
    f.material = flame;
    f.scaling.setAll(size);
    return f;
  }
  return { box, fire, flame, light, sky, walls, mat };
}
export type Art = ReturnType<typeof art>;
