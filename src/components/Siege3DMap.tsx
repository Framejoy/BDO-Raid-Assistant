import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface KeepMarker {
  id: number;
  name: string;
  color: string;
  x: number;
  z: number;
}

export const Siege3DMap: React.FC<{ suspended: boolean }> = ({ suspended }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [keeps, setKeeps] = useState<KeepMarker[]>([
    { id: 1, name: "Наш Кип (Застройка А)", color: "#22c55e", x: -4, z: 2 },
    { id: 2, name: "Враг №1 (Пушки с горы)", color: "#ef4444", x: 5, z: -3 }
  ]);
  const [disabled3D, setDisabled3D] = useState(false);

  useEffect(() => {
    if (suspended || disabled3D || !mountRef.current) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b0f19");
    const camera = new THREE.PerspectiveCamera(50, 800 / 450, 0.1, 1000);
    camera.position.set(0, 14, 14);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(800, 450);
    mountRef.current.innerHTML = "";
    mountRef.current.appendChild(renderer.domElement);

    const grid = new THREE.GridHelper(20, 20, 0x334155, 0x1e293b);
    scene.add(grid);

    keeps.forEach(k => {
      const geo = new THREE.BoxGeometry(1.4, 1.8, 1.4);
      const mat = new THREE.MeshBasicMaterial({ color: k.color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(k.x, 0.9, k.z);
      scene.add(mesh);
    });

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      scene.rotation.y += 0.002;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
    };
  }, [keeps, suspended, disabled3D]);

  const exportScheme = () => {
    const blob = new Blob([JSON.stringify(keeps, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "siege_keeps_scheme.json";
    a.click();
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
        <button onClick={() => setKeeps([...keeps, { id: keeps.length + 1, name: `Кип #${keeps.length + 1}`, color: "#eab308", x: Math.random() * 10 - 5, z: Math.random() * 10 - 5 }])} style={{ padding: "8px 12px", background: "#2563eb", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
          + Добавить кип на карту
        </button>
        <button onClick={exportScheme} style={{ padding: "8px 12px", background: "#059669", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
          💾 Сохранить схему для альянса (.json)
        </button>
        <button onClick={() => setDisabled3D(!disabled3D)} style={{ padding: "8px 12px", background: "#475569", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
          {disabled3D ? "▶️ Включить 3D-рендер" : "⏸️ Отключить 3D (0% нагрузки)"}
        </button>
      </div>
      {!disabled3D && <div ref={mountRef} style={{ borderRadius: 8, overflow: "hidden", border: "1px solid #334155", width: 800, height: 450 }} />}
    </div>
  );
};
