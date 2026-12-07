import { CatmullRomCurve3, CubicBezierCurve3, Vector3 } from 'three';
import { art } from '../config/art';
import { seededRandom, type LightPath } from './paths';

export const branchLayers = [
  { height: -3.77, reach: 3.67, count: 10, drop: 0.64 },
  { height: -2.74, reach: 3.28, count: 10, drop: 0.58 },
  { height: -1.62, reach: 2.96, count: 9, drop: 0.52 },
  { height: -0.49, reach: 2.63, count: 9, drop: 0.44 },
  { height: 0.69, reach: 2.24, count: 8, drop: 0.39 },
  { height: 1.82, reach: 1.77, count: 7, drop: 0.32 },
  { height: 2.96, reach: 1.27, count: 6, drop: 0.25 },
  { height: 3.94, reach: 0.74, count: 5, drop: 0.18 },
] as const;

const up = new Vector3(0, 1, 0);
const turn = Math.PI * 2;

export function createBranches(): LightPath[] {
  const random = seededRandom(art.seed);
  const between = (min: number, max: number) => min + (max - min) * random();
  const paths: LightPath[] = [];

  for (const layer of branchLayers) {
    const azimuth = between(0, turn);
    for (let index = 0; index < layer.count; index++) {
      const angle = azimuth + (index + between(-0.31, 0.31)) * turn / layer.count;
      const reach = layer.reach * between(0.79, 1.12);
      const y = layer.height + between(-0.36, 0.36);
      const twist = between(-0.45, 0.45);
      const light = between(0.44, 0.92);
      const radial = (length: number, bend: number, height: number) => new Vector3(
        Math.cos(angle + bend) * length,
        height,
        Math.sin(angle + bend) * length,
      );
      const spine = new CubicBezierCurve3(
        radial(between(0.13, 0.43), -twist, y + between(0.32, 0.7)),
        radial(reach * 0.30, -twist * 0.45, y + between(0.04, 0.43)),
        radial(reach * 0.77, twist * 0.18, y - layer.drop * between(0.82, 1.76)),
        radial(reach, twist, y - layer.drop * between(0.55, 1.12)),
      );
      paths.push({
        curve: spine,
        spread: between(0.10, 0.20),
        dust: 78 + reach * 36,
        flow: 44 + reach * 11,
        brightness: light,
        filament: between(0.09, 0.24),
        phase: random(),
      });

      // Alternating lateral sprays break each bough into smaller, swept tips.
      const forks = Math.round(6 + reach * 1.2);
      for (let fork = 0; fork < forks; fork++) {
        const t = 0.23 + 0.69 * (fork + between(0.03, 0.93)) / forks;
        const root = spine.getPoint(t);
        const outward = spine.getTangent(t).setY(0).normalize();
        const lateral = new Vector3().crossVectors(up, outward);
        const side = fork % 2 === 0 ? 1 : -1;
        const taper = 1 - t * 0.65;
        const length = between(0.23, 0.47) * reach * taper + 0.12;
        const forkDirection = outward.clone().multiplyScalar(between(0.49, 0.91))
          .addScaledVector(lateral, side * between(0.36, 0.95)).normalize();
        const forkTip = root.clone().addScaledVector(forkDirection, length);
        forkTip.y += between(-0.40, 0.31) * (0.56 + layer.reach * 0.20);
        const twig = new CubicBezierCurve3(
          root,
          root.clone().addScaledVector(outward, length * 0.31).addScaledVector(up, between(-0.12, 0.12)),
          forkTip.clone().addScaledVector(forkDirection, -length * 0.27)
            .addScaledVector(up, between(-0.18, 0.10)),
          forkTip,
        );
        paths.push({
          curve: twig,
          spread: between(0.068, 0.14),
          dust: 28 + length * 38,
          flow: 11 + length * 12,
          brightness: light * between(0.57, 1.15),
          filament: between(0.015, 0.13),
          phase: random(),
        });

        if (fork % 3 === 1) {
          const sprout = twig.getPoint(between(0.38, 0.67));
          const sproutTip = sprout.clone().addScaledVector(outward, length * between(0.30, 0.63))
            .addScaledVector(lateral, side * between(0.05, 0.25))
            .addScaledVector(up, between(0.06, 0.29));
          paths.push({
            curve: new CubicBezierCurve3(
              sprout,
              sprout.clone().addScaledVector(outward, length * 0.15),
              sproutTip.clone().addScaledVector(up, -0.10),
              sproutTip,
            ),
            spread: 0.056,
            dust: 20,
            flow: 5,
            brightness: light * 0.73,
            filament: 0.02,
            phase: random(),
          });
        }
      }

      // A few loose filaments slide past the sprays at different heights and phases.
      const wisps = index % 3 === 0 ? 2 : 1;
      for (let wisp = 0; wisp < wisps; wisp++) {
        const phase = random();
        const stations = Array.from({ length: 8 }, (_, station) => {
          const t = station / 7;
          const at = spine.getPoint(0.12 + t * 0.88);
          const tangent = spine.getTangent(t);
          const tangentSide = new Vector3().crossVectors(tangent, up).normalize();
          const rise = Math.sin(t * Math.PI) * (0.12 + reach * 0.075);
          return at.addScaledVector(up, rise * Math.sin(t * 4.1 + phase * turn) + 0.16)
            .addScaledVector(tangentSide, rise * Math.cos(t * 4.1 + phase * turn));
        });
        paths.push({
          curve: new CatmullRomCurve3(stations),
          spread: 0.037,
          dust: 13 + reach * 11,
          flow: 48 + reach * 24,
          brightness: light * 0.96,
          filament: between(0.23, 0.52),
          phase,
        });
      }
    }
  }

  // Fine apical sprays continue toward the star with space between their ends.
  for (let index = 0; index < 9; index++) {
    const angle = index / 9 * turn + between(-0.3, 0.3);
    const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    const root = new Vector3(0, between(3.77, 4.11), 0).addScaledVector(direction, between(0.12, 0.26));
    const end = new Vector3(0, between(4.19, 4.57), 0).addScaledVector(direction, between(0.15, 0.45));
    paths.push({
      curve: new CubicBezierCurve3(
        root,
        root.clone().addScaledVector(direction, 0.18).addScaledVector(up, 0.38),
        end.clone().addScaledVector(up, -0.19),
        end,
      ),
      spread: 0.065,
      dust: 46,
      flow: 28,
      brightness: between(0.51, 0.79),
      filament: 0.11,
      phase: random(),
    });
  }
  return paths;
}
