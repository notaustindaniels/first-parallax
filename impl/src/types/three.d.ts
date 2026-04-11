/**
 * Minimal Three.js type declarations for Node.js-side code.
 * Three.js runs in the browser page (src/page/), but OBJ-205's ObjectPool
 * needs Three.js types for its interface contracts. This declaration
 * provides just enough typing for TypeScript compilation.
 */
declare module 'three' {
  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    copy(v: Vector3): this;
    clone(): Vector3;
    add(v: Vector3): this;
    sub(v: Vector3): this;
    subVectors(a: Vector3, b: Vector3): this;
    multiplyScalar(s: number): this;
    dot(v: Vector3): number;
    crossVectors(a: Vector3, b: Vector3): this;
    normalize(): this;
    length(): number;
    applyMatrix4(m: Matrix4): this;
    distanceTo(v: Vector3): number;
  }

  export class Euler {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
  }

  export class Matrix4 {
    constructor();
    multiplyMatrices(a: Matrix4, b: Matrix4): this;
  }

  export class Object3D {
    position: Vector3;
    rotation: Euler;
    scale: Vector3;
    matrixWorld: Matrix4;
    children: Object3D[];
    add(object: Object3D): this;
    remove(object: Object3D): this;
    updateMatrixWorld(force?: boolean): void;
  }

  export class Scene extends Object3D {
    constructor();
  }

  export class BufferGeometry {
    boundingSphere: Sphere | null;
    computeBoundingSphere(): void;
    dispose(): void;
  }

  export class PlaneGeometry extends BufferGeometry {
    constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number);
    parameters: { width: number; height: number };
  }

  export class Material {
    transparent: boolean;
    opacity: number;
    side: number;
    dispose(): void;
  }

  export class MeshBasicMaterial extends Material {
    constructor(parameters?: {
      transparent?: boolean;
      opacity?: number;
      side?: number;
      color?: number | string;
      map?: Texture;
    });
  }

  export class Mesh extends Object3D {
    geometry: BufferGeometry;
    material: Material | Material[];
    constructor(geometry?: BufferGeometry, material?: Material | Material[]);
  }

  export class Sphere {
    center: Vector3;
    radius: number;
    constructor(center?: Vector3, radius?: number);
    clone(): Sphere;
  }

  export class Frustum {
    constructor();
    setFromProjectionMatrix(m: Matrix4): this;
    intersectsSphere(sphere: Sphere): boolean;
    containsPoint(point: Vector3): boolean;
  }

  export class PerspectiveCamera extends Object3D {
    fov: number;
    aspect: number;
    near: number;
    far: number;
    projectionMatrix: Matrix4;
    matrixWorldInverse: Matrix4;
    constructor(fov?: number, aspect?: number, near?: number, far?: number);
    lookAt(target: Vector3): void;
    lookAt(x: number, y: number, z: number): void;
    updateProjectionMatrix(): void;
  }

  export class Texture {
    constructor();
  }

  export const DoubleSide: number;
  export const FrontSide: number;
  export const BackSide: number;
}
