// src/components/world/worldFido.js
// Fido, the husky companion. The model comes from Blender as separate parts with their
// origins at the joints (Fido_Body pitched about the rear hips, Fido_Head at the neck,
// Fido_Tail at its base, Fido_Leg{FL,FR,BL,BR} at shoulder/hip), so he is animated here
// procedurally: trot between stations, then turn to the camera, sit and wag.
//
// Route: out along the current station's path to the plaza, round the plaza on an arc
// (clear of the core and the pillar ring), then down the next station's path. Paths
// and station fronts are flat ground, so he only needs a height probe on the island.
import * as THREE from 'three';

const PLAZA_R = 7.6;
const smoothstep = (x) => x * x * (3 - 2 * x);

export default function createFido(root, ground, floors, reduced) {
	const part = (n) => root.getObjectByName(n);
	const body = part('Fido_Body');
	const head = part('Fido_Head');
	const tail = part('Fido_Tail');
	const legs = { FL: part('Fido_LegFL'), FR: part('Fido_LegFR'), BL: part('Fido_LegBL'), BR: part('Fido_LegBR') };
	if (!body || !head || !tail || Object.values(legs).some((l) => !l)) return null;
	const bodyY = body.position.y;

	const ray = new THREE.Raycaster();
	const DOWN = new THREE.Vector3(0, -1, 0);
	const probe = new THREE.Vector3();
	// While trotting only the island surface is probed (cheap); where he stops, station
	// floors and kerbs count too, ignoring anything tall like pillars.
	const groundAt = (x, z, withFloors = false) => {
		const meshes = withFloors ? [ground, floors].filter(Boolean) : [ground].filter(Boolean);
		if (!meshes.length) return 0;
		ray.set(probe.set(x, 30, z), DOWN);
		const hit = ray.intersectObjects(meshes, false).find((h) => h.point.y < 0.8);
		return hit ? hit.point.y : 0;
	};
	root.scale.setScalar(1.35); // a touch heroic, so he reads at station distance
	// his collar glows; a soft fill from it keeps him readable in every station's light
	const collarLight = new THREE.PointLight(0x9fd4ff, 0.9, 2.5, 1.8);
	collarLight.position.set(0.5, 1.0, 1.0);
	root.add(collarLight);

	let path = null; // { pts, lens, total, d, speed }
	let yaw = 0;
	let sit = 1;
	let phase = 0;
	const dirTmp = new THREE.Vector3();

	const route = (from, to) => {
		const pts = [from.clone()];
		const a0 = Math.atan2(from.z, from.x);
		const a1 = Math.atan2(to.z, to.x);
		let da = a1 - a0;
		while (da > Math.PI) da -= Math.PI * 2;
		while (da < -Math.PI) da += Math.PI * 2;
		const nearPlaza = (v) => Math.hypot(v.x, v.z) < PLAZA_R + 1.5;
		if (Math.abs(da) > 0.2 || nearPlaza(from) || nearPlaza(to)) {
			const steps = Math.max(1, Math.ceil(Math.abs(da) / 0.3));
			for (let i = 0; i <= steps; i += 1) {
				const a = a0 + (da * i) / steps;
				pts.push(new THREE.Vector3(Math.cos(a) * PLAZA_R, 0, Math.sin(a) * PLAZA_R));
			}
		}
		pts.push(to.clone());
		const lens = [0];
		for (let i = 1; i < pts.length; i += 1) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
		return { pts, lens, total: lens[lens.length - 1] };
	};

	const place = (spot) => {
		path = null;
		root.position.set(spot.x, groundAt(spot.x, spot.z, true), spot.z);
	};

	const goTo = (spot) => {
		if (reduced) { place(spot); return; }
		const r = route(root.position, spot);
		if (r.total < 0.3) return;
		path = { ...r, d: 0, speed: Math.min(15, Math.max(7, r.total / 3)) };
	};

	const update = (dt, t, camPos) => {
		let targetYaw;
		if (path) {
			path.d = Math.min(path.total, path.d + path.speed * dt);
			let i = 1;
			while (i < path.lens.length - 1 && path.lens[i] < path.d) i += 1;
			const a = path.pts[i - 1];
			const b = path.pts[i];
			const segLen = Math.max(1e-4, path.lens[i] - path.lens[i - 1]);
			const k = (path.d - path.lens[i - 1]) / segLen;
			root.position.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k);
			root.position.y = groundAt(root.position.x, root.position.z);
			dirTmp.subVectors(b, a);
			targetYaw = Math.atan2(dirTmp.x, dirTmp.z);
			phase += dt * path.speed * 2.4;
			if (path.d >= path.total) {
				path = null;
				root.position.y = groundAt(root.position.x, root.position.z, true);
			}
		} else {
			targetYaw = Math.atan2(camPos.x - root.position.x, camPos.z - root.position.z);
		}
		let dy = targetYaw - yaw;
		while (dy > Math.PI) dy -= Math.PI * 2;
		while (dy < -Math.PI) dy += Math.PI * 2;
		yaw += dy * Math.min(1, dt * (path ? 10 : 4));
		if (reduced) yaw = targetYaw;
		root.rotation.y = yaw;

		const walking = !!path;
		sit += ((walking ? 0 : 1) - sit) * Math.min(1, dt * (walking ? 12 : 5));
		if (reduced) sit = walking ? 0 : 1;
		const s = smoothstep(Math.max(0, Math.min(1, sit)));
		const w = 1 - s;
		const swing = Math.sin(phase) * 0.6 * w;
		const bob = Math.abs(Math.sin(phase)) * 0.04 * w;

		// Sitting: the body pitches up about the rear hips and drops onto its haunches
		body.rotation.x = -0.55 * s;
		body.position.y = bodyY - 0.24 * s + bob;
		legs.FL.rotation.x = 0.55 * s + swing;
		legs.BR.rotation.x = -1.1 * s + swing;
		legs.FR.rotation.x = 0.55 * s - swing;
		legs.BL.rotation.x = -1.1 * s - swing;
		legs.FL.scale.y = legs.FR.scale.y = 1 + 0.12 * s;
		legs.BL.scale.y = legs.BR.scale.y = 1 - 0.3 * s;
		const still = reduced ? 0 : 1;
		head.rotation.x = 0.4 * s + Math.sin(phase * 2) * 0.05 * w;
		head.rotation.z = still * s * Math.sin(t * 0.6) * Math.max(0, Math.sin(t * 0.23)) * 0.25; // the occasional head tilt
		tail.rotation.z = still * Math.sin(t * (walking ? 7 : 11)) * (walking ? 0.25 : 0.4);
	};

	const ABOVE = new THREE.Vector3(0, 0.55, 0);
	const headWorld = (out) => head.getWorldPosition(out).add(ABOVE);
	const pick = (raycaster) => raycaster.intersectObject(root, true).length > 0;

	return { place, goTo, update, headWorld, pick, isWalking: () => !!path };
}
