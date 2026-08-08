import { nextTick } from 'vue';
import type { ElTree, ElScrollbar } from 'element-plus';
import type {
  MaterialConfig,
  MaterialWithUniforms,
} from '@/types/rightPanelTypes';
import * as THREE from 'three';





/**
 * 释放材质资源
 * @param material - 要释放的材质对象
 */
export const disposeMaterial = (
  material: THREE.Mesh | THREE.Material | THREE.Material[]
): void => {
  if (!material) return;

  const disposeSingleMaterial = (mat: THREE.Material) => {
    // 释放纹理
    Object.values(mat).forEach((value) => {
      if (value instanceof THREE.Texture) {
        value.dispose();
      }
    });

    // 释放 uniforms
    const materialWithUniforms = mat as MaterialWithUniforms;
    if (materialWithUniforms.uniforms) {
      Object.values(materialWithUniforms.uniforms).forEach((uniform) => {
        if (uniform?.value?.dispose) {
          uniform.value.dispose();
        }
      });
    }
    // 释放材质本身
    mat.dispose();
  };

  if (material instanceof THREE.Mesh && material.material) {
    // 处理网格对象的材质
    if (Array.isArray(material.material)) {
      material.material.forEach(disposeSingleMaterial);
    } else {
      disposeSingleMaterial(material.material);
    }
  } else if (material instanceof THREE.Material) {
    // 直接处理材质对象
    disposeSingleMaterial(material);
  } else if (Array.isArray(material)) {
    // 处理材质数组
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
 *  释放贴图资源
 * @param material -
 */
export const disposeTextures = (material: THREE.Material) => {
  Object.values(material).forEach((value) => {
    if (value instanceof THREE.Texture) {
      value.dispose();
    }
  });
};

