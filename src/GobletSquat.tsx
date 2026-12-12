import { useEffect, useRef, useState } from "react";
import * as T from "three";

export default function GobletSquat() {
  const mount = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [available, setAvailable] = useState(true);
  const motion = useRef(playing);
  const angle = useRef(0.65);
  useEffect(() => {
    motion.current = playing;
  }, [playing]);
  useEffect(() => {
    const host = mount.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch {
      setAvailable(false);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.append(renderer.domElement);
    const scene = new T.Scene();
    scene.background = new T.Color(0xe9ecee);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    scene.add(new T.HemisphereLight(0xffffff, 0x82818a, 2));
    const key = new T.DirectionalLight(0xfff5ea, 2.6);
    key.position.set(-2, 4, 3);
    scene.add(key);
    const material = (color: number) =>
      new T.MeshStandardMaterial({ color, roughness: 0.65 });
    const skin = material(0xb3b5b7),
      muscle = material(0xbc514b),
      bell = material(0x333e44);
    const sphere = new T.SphereGeometry(1, 32, 24);
    const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
    const oval = (
      parent: T.Object3D,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat = skin,
    ) => {
      const mesh = new T.Mesh(sphere, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      parent.add(mesh);
      return mesh;
    };
    const group = (parent: T.Object3D) => {
      const g = new T.Group();
      parent.add(g);
      return g;
    };
    const profile = (
      parent: T.Object3D,
      rings: number[][],
      depth: number,
      mat = skin,
    ) => {
      const geo = new T.LatheGeometry(
        rings.map(([y, r]) => new T.Vector2(r, y)),
        40,
      );
      const mesh = new T.Mesh(geo, mat);
      mesh.scale.z = depth;
      parent.add(mesh);
      return mesh;
    };
    const torso = group(scene);
    profile(
      torso,
      [
        [-0.06, 0.03],
        [-0.025, 0.134],
        [0.06, 0.16],
        [0.14, 0.13],
        [0.23, 0.148],
        [0.33, 0.2],
        [0.41, 0.198],
        [0.455, 0.09],
        [0.46, 0.035],
      ],
      0.69,
    );
    oval(torso, 0, 0.475, 0, 0.065, 0.09, 0.066);
    const head = group(torso);
    head.position.y = 0.53;
    profile(
      head,
      [
        [-0.023, 0.03],
        [0, 0.061],
        [0.05, 0.078],
        [0.11, 0.091],
        [0.17, 0.092],
        [0.21, 0.072],
        [0.233, 0.028],
        [0.236, 0],
      ],
      1.05,
    );
    oval(head, 0, 0.084, 0.091, 0.014, 0.028, 0.019);
    oval(head, 0, 0.022, 0.067, 0.041, 0.022, 0.022);
    for (const s of [-1, 1]) {
      oval(head, s * 0.035, 0.114, 0.084, 0.03, 0.012, 0.013);
      oval(head, s * 0.048, 0.067, 0.065, 0.032, 0.027, 0.019);
      oval(head, s * 0.087, 0.094, -0.003, 0.015, 0.027, 0.015);
      oval(torso, s * 0.097, 0.36, 0.075, 0.104, 0.071, 0.059);
      oval(torso, s * 0.078, 0.033, -0.059, 0.099, 0.098, 0.077, muscle);
      for (let i = 0; i < 3; i++)
        oval(torso, s * 0.039, 0.265 - i * 0.052, 0.088, 0.038, 0.035, 0.023);
    }
    const up = v(0, 1, 0);
    function align(g: T.Object3D, start: T.Vector3, end: T.Vector3) {
      const delta = end.clone().sub(start);
      g.position.copy(start);
      g.quaternion.setFromUnitVectors(up, delta.normalize());
    }
    // Segments run from the lower joint toward the upper joint.
    const legs = [-1, 1].map((s) => {
      const thigh = group(scene),
        shin = group(scene);
      profile(
        thigh,
        [
          [0, 0.054],
          [0.055, 0.076],
          [0.14, 0.087],
          [0.27, 0.104],
          [0.38, 0.102],
          [0.45, 0.074],
        ],
        1.04,
        muscle,
      );
      oval(thigh, s * 0.024, 0.237, 0.047, 0.069, 0.187, 0.055, muscle);
      oval(thigh, -s * 0.044, 0.119, 0.039, 0.046, 0.086, 0.043, muscle);
      profile(
        shin,
        [
          [0, 0.04],
          [0.08, 0.043],
          [0.19, 0.053],
          [0.29, 0.074],
          [0.35, 0.069],
          [0.43, 0.052],
        ],
        0.92,
      );
      oval(shin, 0, 0.265, -0.032, 0.061, 0.125, 0.053);
      const knee = oval(scene, 0, 0, 0, 0.065, 0.068, 0.064);
      const x = s * 0.172;
      const foot = oval(scene, x, 0.049, 0.067, 0.061, 0.049, 0.142);
      foot.rotation.y = s * 0.14;
      return { s, x, shin, thigh, knee };
    });
    const weight = group(torso);
    weight.position.set(0, 0.29, 0.217);
    oval(weight, 0, -0.025, 0, 0.086, 0.078, 0.08, bell);
    const handle = new T.Mesh(new T.TorusGeometry(0.067, 0.012, 12, 40), bell);
    handle.position.y = 0.057;
    weight.add(handle);
    for (const s of [-1, 1]) {
      const shoulder = v(s * 0.194, 0.392, 0.008),
        elbow = v(s * 0.157, 0.169, 0.125),
        wrist = v(s * 0.065, 0.343, 0.217);
      oval(torso, shoulder.x, shoulder.y, shoulder.z, 0.077, 0.083, 0.078);
      const upper = group(torso);
      align(upper, elbow, shoulder);
      oval(upper, 0, 0.13, 0, 0.06, 0.14, 0.058);
      oval(upper, 0, 0.125, 0.031, 0.044, 0.091, 0.032);
      const fore = group(torso);
      align(fore, elbow, wrist);
      oval(fore, 0, 0.095, 0, 0.045, 0.113, 0.044);
      oval(torso, elbow.x, elbow.y, elbow.z, 0.043, 0.046, 0.045);
      oval(torso, wrist.x, wrist.y, wrist.z, 0.032, 0.044, 0.031);
    }
    const shadow = new T.MeshBasicMaterial({ color: 0xcdd1d3 });
    const base = new T.Mesh(new T.CircleGeometry(0.62, 80), shadow);
    base.rotation.x = -Math.PI / 2;
    base.scale.y = 0.68;
    scene.add(base);
    const resize = new ResizeObserver(() => {
      if (host.clientWidth)
        renderer.setSize(host.clientWidth, host.clientHeight);
    });
    resize.observe(host);
    let frame = 0,
      last = 0,
      phase = 0.95;
    function draw(now: number) {
      if (motion.current) phase += Math.min((now - last) / 1000, 0.05) * 1.55;
      last = now;
      const depth = (1 - Math.cos(phase)) / 2;
      const hipY = 0.958 - 0.36 * depth,
        hipZ = -0.04 - 0.19 * depth;
      torso.position.set(0, hipY, hipZ);
      torso.rotation.x = 0.065 + 0.41 * depth;
      head.rotation.x = -torso.rotation.x * 0.84;
      for (const { s, x, shin, thigh, knee } of legs) {
        const ankle = v(x, 0.083, 0),
          hip = v(s * 0.11, hipY, hipZ);
        const axis = hip.clone().sub(ankle),
          length = axis.length();
        axis.normalize();
        const forward = v(0, 0, 1);
        forward.addScaledVector(axis, -forward.dot(axis)).normalize();
        const along = (0.43 ** 2 - 0.45 ** 2 + length ** 2) / (2 * length);
        const joint = ankle
          .clone()
          .addScaledVector(axis, along)
          .addScaledVector(
            forward,
            Math.sqrt(Math.max(0, 0.43 ** 2 - along ** 2)),
          );
        align(shin, ankle, joint);
        align(thigh, joint, hip);
        knee.position.copy(joint);
      }
      const aspect = host.clientWidth / Math.max(1, host.clientHeight);
      const half = Math.max(0.97, 0.54 / Math.max(0.1, aspect));
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.position.set(
        4 * Math.sin(angle.current),
        1.42,
        4 * Math.cos(angle.current),
      );
      camera.lookAt(0, 0.85, 0);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) obj.geometry.dispose();
      });
      [skin, muscle, bell, shadow].forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  const drag = useRef<number | null>(null);
  return (
    <figure style={{ margin: "12px 0" }}>
      <div
        ref={mount}
        role="img"
        aria-label="Goblet squat with a kettlebell held at the chest"
        style={{
          height: "min(54vh, 420px)",
          background: "#e9ecee",
          borderRadius: 12,
          touchAction: "pan-y",
          cursor: "grab",
          overflow: "hidden",
        }}
        onPointerDown={(e) => {
          drag.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current !== null) {
            angle.current += (e.clientX - drag.current) * 0.012;
            drag.current = e.clientX;
          }
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      />
      {available ? (
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button onClick={() => setPlaying((p) => !p)}>
            {playing ? "Pause" : "Play"}
          </button>
          <button
            onClick={() => {
              angle.current = 0;
            }}
          >
            Front
          </button>
          <button
            onClick={() => {
              angle.current = Math.PI / 2;
            }}
          >
            Side
          </button>
        </div>
      ) : (
        <p>3D preview requires WebGL.</p>
      )}
    </figure>
  );
}
