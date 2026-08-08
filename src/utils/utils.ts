import * as THREE from 'three';

type MaterialWithUniforms = THREE.Material & {
  uniforms?: Record<string, { value?: { dispose?: () => void } }>;
};

/**
 * 释放材质资源
 * @param material - 要释放的材质对象
 */
export const disposeMaterial = (
  material: THREE.Mesh | THREE.Material | THREE.Material[]
): void => {
  if (!material) return;

  const disposeSingleMaterial = (mat: THREE.Material) => {
    Object.values(mat).forEach((value) => {
      if (value instanceof THREE.Texture) {
        value.dispose();
      }
    });

    const materialWithUniforms = mat as MaterialWithUniforms;
    if (materialWithUniforms.uniforms) {
      Object.values(materialWithUniforms.uniforms).forEach((uniform) => {
        if (uniform?.value?.dispose) {
          uniform.value.dispose();
        }
      });
    }
    mat.dispose();
  };

  if (material instanceof THREE.Mesh && material.material) {
    if (Array.isArray(material.material)) {
      material.material.forEach(disposeSingleMaterial);
    } else {
      disposeSingleMaterial(material.material);
    }
  } else if (material instanceof THREE.Material) {
    disposeSingleMaterial(material);
  } else if (Array.isArray(material)) {
    material.forEach(disposeSingleMaterial);
  }
};

/**
 * 释放场景资源（Mesh / Line / Points；geometry / material 去重）
 * @param scene - 要释放的场景
 */
export const disposeScene = (scene: THREE.Scene | null | undefined) => {
  if (!scene) return;

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  scene.traverse((object: THREE.Object3D) => {
    if (
      !(
        object instanceof THREE.Mesh ||
        object instanceof THREE.Line ||
        object instanceof THREE.Points
      )
    ) {
      return;
    }
    if (object.geometry) {
      geometries.add(object.geometry);
    }
    if (object.material) {
      const list = Array.isArray(object.material)
        ? object.material
        : [object.material];
      list.forEach((mat) => {
        if (mat) materials.add(mat);
      });
    }
  });

  geometries.forEach((geo) => geo.dispose());
  materials.forEach((mat) => disposeMaterial(mat));
  scene.clear();
};

/**
 * 释放贴图资源
 * @param material -
 */
export const disposeTextures = (material: THREE.Material) => {
  Object.values(material).forEach((value) => {
    if (value instanceof THREE.Texture) {
      value.dispose();
    }
  });
};
