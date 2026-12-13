import Havok from "@babylonjs/havok";
import wasm from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import { PhysicsAggregate } from "@babylonjs/core/Physics/v2/physicsAggregate";
import { PhysicsShapeType as Shape } from "@babylonjs/core/Physics/v2/IPhysicsEnginePlugin";
import "@babylonjs/core/Physics/physicsEngineComponent";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";
import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Quaternion } from "@babylonjs/core/Maths/math.vector";
import { V, type Art } from "./art";
export const loadPhysics = () => Havok({ locateFile: () => wasm });
export type BodyState = {
  id: string;
  pos: number[];
  rot: number[];
  v: number[];
  spin: number[];
};
export function physics(
  s: Scene,
  api: Awaited<ReturnType<typeof loadPhysics>>,
  art: Art,
  saved: BodyState[],
  impact: (mesh: Mesh, breaks: boolean) => void,
) {
  s.enablePhysics(new V(0, -9.81, 0), new HavokPlugin(true, api));
  const active = new Map<Mesh, { id: string; agg: PhysicsAggregate }>();
  for (const mesh of art.walls)
    new PhysicsAggregate(mesh, Shape.MESH, { mass: 0 }, s);
  function body(mesh: Mesh, id: string, mass: number, glass = false) {
    const old = saved.find((o) => o.id === id);
    if (old) {
      mesh.position.copyFromFloats(old.pos[0], old.pos[1], old.pos[2]);
      mesh.rotationQuaternion = Quaternion.FromArray(old.rot);
    }
    const agg = new PhysicsAggregate(
      mesh,
      Shape.BOX,
      { mass, friction: 0.68, restitution: 0.1 },
      s,
    );
    if (!mass) return agg;
    active.set(mesh, { id, agg });
    if (old) {
      agg.body.setLinearVelocity(V.FromArray(old.v));
      agg.body.setAngularVelocity(V.FromArray(old.spin));
    }
    let last = 0;
    agg.body.setCollisionCallbackEnabled(true);
    agg.body.getCollisionObservable().add((e) => {
      if (
        !active.has(mesh) ||
        performance.now() - last < 400 ||
        e.impulse < 0.95 * mass
      )
        return;
      last = performance.now();
      const breaks = glass && e.impulse > 3.1 * mass;
      queueMicrotask(() => {
        if (active.has(mesh) && !s.isDisposed) impact(mesh, breaks);
      });
    });
    return agg;
  }
  function remove(mesh: Mesh) {
    active.get(mesh)?.agg.dispose();
    active.delete(mesh);
    mesh.dispose();
  }
  function snapshot() {
    return Array.from(active, ([m, { id, agg }]) => ({
      id,
      pos: m.position.asArray(),
      rot: m.rotationQuaternion!.asArray(),
      v: agg.body.getLinearVelocity().asArray(),
      spin: agg.body.getAngularVelocity().asArray(),
    }));
  }
  return { body, active, remove, snapshot };
}
