"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DoubleSide,
  Group,
  MeshBasicMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
} from "three";

type Movie = {
  id: number;
  title: string;
  posterPath?: string;
};

type DoorPosition = {
  x: number;
  z: number;
  rotationY: number;
};

type HallwaySceneProps = {
  movies: Movie[];
  activeIndex: number;
  onActiveChange: (index: number) => void;
  isActive: boolean;
};

type PosterStatus = {
  loaded: number;
  failed: number;
  lastUrl?: string;
};

const fallbackPoster =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6bZq1UAAAAASUVORK5CYII=";
const DEBUG_POSTER = false;
const DOM_POSTER = true;
const debugPosterUrl =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='900'><rect width='100%25' height='100%25' fill='%230b0f1b'/><rect x='30' y='30' width='540' height='840' rx='28' fill='%23172233' stroke='%23f2d79b' stroke-width='6'/><text x='50%25' y='45%25' fill='%23f2d79b' font-size='56' font-family='Arial' text-anchor='middle'>TEST</text><text x='50%25' y='55%25' fill='%23f2d79b' font-size='48' font-family='Arial' text-anchor='middle'>POSTER</text></svg>";

const buildDoorPositions = (count: number): DoorPosition[] => {
  const spacing = 6;
  const startZ = -6;
  const offsetX = 3.4;

  return Array.from({ length: count }, (_, index) => {
    const z = startZ - index * spacing;
    const side = index % 2 === 0 ? -1 : 1;
    return {
      x: side * offsetX,
      z,
      rotationY: side > 0 ? Math.PI / 2 : -Math.PI / 2,
    };
  });
};

const useKeyControls = (enabled: boolean) => {
  const keys = useRef({ left: false, right: false, forward: false, back: false });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!enabled) return;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
        event.preventDefault();
      }
      if (event.key === "ArrowLeft") keys.current.left = true;
      if (event.key === "ArrowRight") keys.current.right = true;
      if (event.key === "ArrowUp") keys.current.forward = true;
      if (event.key === "ArrowDown") keys.current.back = true;
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (!enabled) return;
      if (event.key === "ArrowLeft") keys.current.left = false;
      if (event.key === "ArrowRight") keys.current.right = false;
      if (event.key === "ArrowUp") keys.current.forward = false;
      if (event.key === "ArrowDown") keys.current.back = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [enabled]);

  return keys;
};

const Door = ({
  movie,
  position,
  isActive,
  onPosterStatus,
}: {
  movie: Movie;
  position: DoorPosition;
  isActive: boolean;
  onPosterStatus: (ok: boolean, url: string) => void;
}) => {
  const posterUrl = DEBUG_POSTER
    ? debugPosterUrl
    : movie.posterPath
      ? `/api/poster?path=${encodeURIComponent(movie.posterPath)}`
      : fallbackPoster;
  const [texture, setTexture] = useState<Texture | null>(null);
  const glow = isActive ? 1.4 : 0.55;
  const bulbs = useMemo(() => Array.from({ length: 7 }), []);

  useEffect(() => {
    let isMounted = true;
    const loader = new TextureLoader();
    loader.setCrossOrigin("anonymous");

    loader.load(
      posterUrl,
      (loaded) => {
        loaded.colorSpace = SRGBColorSpace;
        loaded.needsUpdate = true;
        if (isMounted) setTexture(loaded);
        onPosterStatus(true, posterUrl);
      },
      undefined,
      () => {
        if (isMounted) setTexture(null);
        onPosterStatus(false, posterUrl);
      }
    );

    return () => {
      isMounted = false;
    };
  }, [posterUrl]);

  return (
    <group position={[position.x, 0, position.z]} rotation={[0, position.rotationY, 0]}>
      <mesh position={[0, 2, -0.16]}>
        <boxGeometry args={[2.9, 5.2, 0.3]} />
        <meshStandardMaterial color="#111626" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 2, 0]}>
        <boxGeometry args={[2.6, 4.8, 0.22]} />
        <meshStandardMaterial color={isActive ? "#f0d9a3" : "#1c2133"} metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[0, 2, 0.18]} rotation={[0, Math.PI, 0]} renderOrder={5}>
        <planeGeometry args={[2.1, 3.0]} />
        <meshBasicMaterial
          map={texture ?? undefined}
          toneMapped={false}
          color="#ffffff"
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 2, 0.35]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.2, 3.1]} />
        <meshBasicMaterial
          map={texture ?? undefined}
          toneMapped={false}
          color="#ffffff"
          side={DoubleSide}
          depthTest={false}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      <mesh position={[0, 3.6, 0.38]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.2, 0.36]} />
        <meshStandardMaterial color="#161c2b" emissive="#e7c87f" emissiveIntensity={glow} />
      </mesh>
      {DOM_POSTER && (
        <Html transform position={[0, 2, 0.22]}>
          <div
            style={{
              width: "210px",
              height: "310px",
              borderRadius: "16px",
              overflow: "hidden",
              border: "2px solid rgba(255, 255, 255, 0.12)",
              boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
              background: "rgba(10, 14, 24, 0.8)",
              transform: "scaleX(-1)",
            }}
          >
            <img
              src={posterUrl}
              alt={movie.title}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        </Html>
      )}
      {bulbs.map((_, index) => (
        <mesh
          key={index}
          position={[-0.9 + index * 0.3, 3.6, 0.2]}
        >
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshStandardMaterial
            color="#f7e3b2"
            emissive="#f7d89a"
            emissiveIntensity={glow}
          />
        </mesh>
      ))}

      <mesh position={[-0.95, 2, -0.32]}>
        <boxGeometry args={[0.5, 4.4, 0.24]} />
        <meshStandardMaterial color="#0f1422" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0.95, 2, -0.32]}>
        <boxGeometry args={[0.5, 4.4, 0.24]} />
        <meshStandardMaterial color="#0f1422" metalness={0.4} roughness={0.35} />
      </mesh>
    </group>
  );
};

const HallwayContent = ({
  movies,
  activeIndex,
  onActiveChange,
  isActive,
}: HallwaySceneProps) => {
  const doors = useMemo(() => buildDoorPositions(movies.length), [movies.length]);
  const keys = useKeyControls(isActive);
  const playerRef = useRef<Group>(null);
  const cameraTarget = useRef(new Vector3(0, 1.4, -6));
  const currentActive = useRef(activeIndex);
  const [posterStatus, setPosterStatus] = useState<PosterStatus>({
    loaded: 0,
    failed: 0,
  });

  useEffect(() => {
    currentActive.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    setPosterStatus({ loaded: 0, failed: 0 });
  }, [movies.length]);

  const handlePosterStatus = (ok: boolean, url: string) => {
    setPosterStatus((prev) => ({
      loaded: prev.loaded + (ok ? 1 : 0),
      failed: prev.failed + (ok ? 0 : 1),
      lastUrl: url,
    }));
  };

  useFrame((state, delta) => {
    const speed = 3;
    const player = playerRef.current;
    if (!player) return;

    let dx = 0;
    let dz = 0;

    if (keys.current.left) dx -= speed * delta;
    if (keys.current.right) dx += speed * delta;
    if (keys.current.forward) dz -= speed * delta;
    if (keys.current.back) dz += speed * delta;

    player.position.x = Math.min(Math.max(player.position.x + dx, -2.2), 2.2);
    player.position.z = Math.min(
      Math.max(player.position.z + dz, -doors.length * 6 - 2),
      2.5
    );

    cameraTarget.current.set(player.position.x, 1.6, player.position.z + 5);
    state.camera.position.lerp(cameraTarget.current, 0.08);
    state.camera.lookAt(player.position.x, 1.3, player.position.z - 3);

    let closestIndex = -1;
    let closestDistance = Number.POSITIVE_INFINITY;

    doors.forEach((door, index) => {
      const distance = Math.hypot(
        player.position.x - door.x,
        player.position.z - door.z
      );
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });

    if (closestIndex >= 0 && closestDistance < 2.6 && currentActive.current !== closestIndex) {
      currentActive.current = closestIndex;
      onActiveChange(closestIndex);
    }
  });

  return (
    <group>
      <fog attach="fog" args={["#0c111a", 6, 36]} />

      <ambientLight intensity={1.0} />
      <pointLight position={[0, 5, -6]} intensity={2.6} color="#f8e2b6" />
      <pointLight position={[0, 4.6, -18]} intensity={2.0} color="#f1d7a1" />
      <pointLight position={[0, 4.6, -30]} intensity={2.0} color="#f8e2b6" />
      <spotLight position={[0, 6, -12]} angle={0.6} penumbra={0.8} intensity={2.6} color="#f9e3b6" />
      <pointLight position={[0, 2.8, 2]} intensity={1.8} color="#ffffff" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -20]}>
        <planeGeometry args={[18, 70]} />
        <meshStandardMaterial color="#0b101c" roughness={0.25} metalness={0.4} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -20]}>
        <planeGeometry args={[7, 70]} />
        <meshStandardMaterial color="#1a2238" roughness={0.15} metalness={0.6} />
      </mesh>

      <mesh rotation={[0, Math.PI / 2, 0]} position={[-5.3, 2.5, -20]}>
        <planeGeometry args={[70, 5.5]} />
        <meshStandardMaterial color="#101624" roughness={0.55} metalness={0.2} side={DoubleSide} />
      </mesh>
      <mesh rotation={[0, -Math.PI / 2, 0]} position={[5.3, 2.5, -20]}>
        <planeGeometry args={[70, 5.5]} />
        <meshStandardMaterial color="#101624" roughness={0.55} metalness={0.2} side={DoubleSide} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 5.5, -20]}>
        <planeGeometry args={[18, 70]} />
        <meshStandardMaterial color="#0b0f19" roughness={0.85} metalness={0.1} />
      </mesh>

      <mesh position={[-4.7, 1.2, -20]}>
        <boxGeometry args={[0.4, 2.4, 70]} />
        <meshStandardMaterial color="#121a2b" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[4.7, 1.2, -20]}>
        <boxGeometry args={[0.4, 2.4, 70]} />
        <meshStandardMaterial color="#121a2b" roughness={0.6} metalness={0.2} />
      </mesh>

      {doors.map((door, index) => (
        <Door
          key={movies[index]?.id ?? index}
          movie={movies[index]}
          position={door}
          isActive={index === activeIndex}
          onPosterStatus={handlePosterStatus}
        />
      ))}

      <group ref={playerRef} position={[0, 0.6, 2]}>
        <mesh>
          <cylinderGeometry args={[0.35, 0.35, 1.2, 16]} />
          <meshStandardMaterial color="#eacb8a" metalness={0.2} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.8, 0]}>
          <sphereGeometry args={[0.35, 16, 16]} />
          <meshStandardMaterial color="#f7efe1" emissive="#f5d9a6" emissiveIntensity={0.3} />
        </mesh>
      </group>

      <Html position={[-3.6, 4.6, -6]}>
        <div
          style={{
            background: "rgba(5, 7, 12, 0.7)",
            color: "#f3e8d0",
            fontSize: "10px",
            padding: "6px 8px",
            borderRadius: "8px",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            maxWidth: "240px",
          }}
        >
          <div>Posters loaded: {posterStatus.loaded}</div>
          <div>Posters failed: {posterStatus.failed}</div>
          {posterStatus.lastUrl ? (
            <div style={{ wordBreak: "break-all", opacity: 0.7 }}>
              {posterStatus.lastUrl}
            </div>
          ) : null}
        </div>
      </Html>
    </group>
  );
};

export default function HallwayScene({
  movies,
  activeIndex,
  onActiveChange,
  isActive,
}: HallwaySceneProps) {
  return (
    <Canvas camera={{ position: [0, 1.6, 6], fov: 55 }}>
      <color attach="background" args={["#0b101c"]} />
      <HallwayContent
        movies={movies}
        activeIndex={activeIndex}
        onActiveChange={onActiveChange}
        isActive={isActive}
      />
    </Canvas>
  );
}
