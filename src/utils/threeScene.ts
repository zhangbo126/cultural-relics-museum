import * as THREE from 'three';
import * as TWEEN from '@tweenjs/tween.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { USDLoader } from 'three/addons/loaders/USDLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { ElMessage } from 'element-plus';
import { ViewportGizmo } from 'three-viewport-gizmo';
import { FOG_COLOR_VALUE } from '@/config/constant';
import type { MODEL_TYPE } from '@/enums/enum';
import { disposeScene } from '@/utils/utils';



class renderScene {
  // 相机实例
  camera: THREE.PerspectiveCamera | null;
  // 渲染器实例
  renderer: THREE.WebGLRenderer | null;
  // 场景实例
  scene: THREE.Scene | null;
  // 控制器实例
  controls: OrbitControls | null;
  // 容器DOM元素
  container: HTMLElement | null;
  // 文件加载器映射表
  fileLoaderMap: Record<string, THREE.Loader>;
  // 模型加载进度回调函数
  modelProgressCallback: ((loaded: number, total: number) => void) | null;
  // 窗口大小变化监听器
  onWindowResizesListener: (() => void) | null;
  // 键盘按下事件监听器
  onKeyDownListener: (event: KeyboardEvent) => void;
  // 键盘松开事件监听器
  onKeyUpListener: (event: KeyboardEvent) => void;
  // 动画帧请求ID
  renderAnimation: number | null;
  // 模型加载状态
  loadingStatus: boolean;

  // 视图辅助器实例
  viewHelper: ViewportGizmo | null;
  constructor(selector: string) {
    this.container = document.querySelector(selector);
    this.camera = null;
    this.renderer = null;
    this.scene = null;
    this.controls = null;  
    this.fileLoaderMap = {
      glb: new GLTFLoader(),
      fbx: new FBXLoader(),
      gltf: new GLTFLoader(),
      obj: new OBJLoader(),
      stl: new STLLoader(),
      usdz: new USDLoader(),
    };
    this.modelProgressCallback = null;
    this.onWindowResizesListener = null;
    this.onKeyDownListener = () => {};
    this.onKeyUpListener = () => {};
    this.renderAnimation = null;
    this.loadingStatus = true;
    this.viewHelper = null;
  }
  /**
   * 初始化场景
   * @returns Promise<boolean>
   */
  init(): Promise<boolean> {
    return new Promise(async (resolve, reject) => {
      if (!this.container) {
        reject(new Error('Container not found'));
        return;
      }
      this.initCamera();
      this.initRender();
      await this.initScene();
      await this.initControls();
      this.sceneAnimation();
      this.addEvenListMouseListener();
      this.onWindowResizes();
      resolve(true);
    });
  }
  /**
   * 初始化渲染器
   */
  initRender(): void {
    if (!this.container) return;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true, // 开启硬件抗锯齿
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance', // 优先使用高性能GPU
    });
    this.renderer.setClearColor(0xcccccc);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // 限制最大像素比为2
    const { offsetWidth, offsetHeight } = this.container;
    this.renderer.setSize(offsetWidth, offsetHeight);
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.autoClear = false;
    this.container.appendChild(this.renderer.domElement);
  }
  /**
   * 初始化相机
   */
  initCamera(): void {
    if (!this.container) return;
    const { offsetWidth, offsetHeight } = this.container;

    const aspectRatio = offsetWidth / offsetHeight;
    this.camera = new THREE.PerspectiveCamera(45, aspectRatio, 0.05, 20000);
    this.camera.position.set(0.607, 3.347, 7.966);
    this.camera.rotation.set(-0.304, 0.048, 0.016);
    this.camera.name = 'Camera';
    this.camera.updateProjectionMatrix();
  }
  /**
   * 初始化场景
   */
  async initScene(): Promise<void> {
    this.scene = new THREE.Scene();
    const hdrLoader = new HDRLoader();
    const texture = await hdrLoader.loadAsync('hdr/view-hdr-11.hdr');
    texture.mapping = THREE.EquirectangularReflectionMapping;

    this.scene.background = new THREE.Color(FOG_COLOR_VALUE);

    this.scene.environment = texture;
    texture.dispose();
    // 调整环境光强度;
    this.scene.backgroundIntensity = 1;
    this.scene.fog = new THREE.FogExp2(FOG_COLOR_VALUE, 0.001);

    return Promise.resolve();
  }

  /**
   * 初始化控制器
   */
  async initControls(): Promise<void> {
    if (!this.camera || !this.renderer || !this.scene) return;
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    // 启用平移
    this.controls.screenSpacePanning = false;
    // 启用平滑缩放
    this.controls.enableZoom = true;
    this.controls.zoomSpeed = 1.0; // 增大缩放速度
    this.controls.panSpeed = 2.0; // 增大平移速度
    // 禁用右键拖动
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    // 设置初始观察点
    this.controls.target.set(0, 0.5, 0);
    this.controls.update();

    // 创建 ViewHelper
    this.viewHelper = new ViewportGizmo(this.camera, this.renderer, {
      size: 90,
      placement: 'bottom-right',
      container: document.querySelector('#scene-render') as HTMLElement,
      font: {
        family: 'helvetica',
        weight: 300,
      },
    });
    this.viewHelper.attachControls(this.controls);

    return Promise.resolve();
  }



  /**
   * 场景动画循环
   */
  sceneAnimation(): void {
    if (!this.controls || !this.renderer || !this.scene || !this.camera) return;
    // 确保动画循环持续进行
    this.renderAnimation = requestAnimationFrame(() => this.sceneAnimation());
    if (this.loadingStatus || this.controls.enabled) {
      // 渲染场景
      this.renderer.render(this.scene, this.camera);
   
    }
  }
  /**
   * 添加事件监听器
   */
  addEvenListMouseListener(): void {
    this.onWindowResizesListener = this.onWindowResizes.bind(this);
    window.addEventListener('resize', this.onWindowResizesListener);
  }

  /**
   * 监听窗口变化
   */
  onWindowResizes() {
    if (!this.container || !this.camera || !this.renderer) return false;
    const { offsetWidth, offsetHeight } = this.container;
    this.camera.aspect = offsetWidth / offsetHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(offsetWidth, offsetHeight);
    this.viewHelper?.update();
  }

  /**
   * 加载模型
   * @param filePath - 模型文件路径
   * @param fileType - 模型文件类型
   * @returns Promise<void>
   */
  loadModel(
    filePath: string,
    fileType: MODEL_TYPE,
    clientX: number,
    clientY: number,
    name: string
  ): Promise<void | boolean> {
    return new Promise((resolve, reject) => {
      if (!this.scene) {
        reject(new Error('Scene not initialized'));
        return;
      }

      this.loadingStatus = false;
      // 获取合适的加载器
      const loader = ['glb', 'gltf'].includes(fileType)
        ? this.getDracoLoader()
        : this.fileLoaderMap[fileType];

      loader.load(
        filePath,
        (result: unknown) => {
     

          this.loadingStatus = true;
          resolve(true);
        },
        this.handleLoadProgress.bind(this),
        (err: unknown) => {
          this.loadingStatus = false;
          ElMessage.error('加载模型失败');
          resolve(true);
        }
      );
    });
  }
  /**


  /**
   * 获取draco加载器
   */
  getDracoLoader() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('draco/');
    dracoLoader.preload();
    return new GLTFLoader().setDRACOLoader(dracoLoader);
  }

  /**
   * 处理加载进度
   * @param xhr - 加载进度事件
   */
  handleLoadProgress(xhr: ProgressEvent): void {
    if (xhr.lengthComputable && this.modelProgressCallback) {
      this.modelProgressCallback(xhr.loaded, xhr.total);
    }
  }

  /**
   * 处理加载错误
   * @param err - 错误信息
   * @returns boolean
   */
  handleLoadError(err: unknown) {
    console.error('加载模型出错:', err);
    if (err instanceof Error) {
      ElMessage.error('文件错误');
    }
    return Promise.resolve(true);
  }

  /**
   * 设置模型加载进度回调函数
   * @param callback - 回调函数
   */
  onProgress(callback: (progressNum: number, totalSize: number) => void) {
    if (typeof callback === 'function') {
      this.modelProgressCallback = callback;
    }
  }




  /**
   * 销毁场景：停止 rAF、卸监听、释放 GPU 资源
   */
  renderDestroy() {
    if (this.renderAnimation !== null) {
      cancelAnimationFrame(this.renderAnimation);
      this.renderAnimation = null;
    }
    if (this.onWindowResizesListener) {
      window.removeEventListener('resize', this.onWindowResizesListener);
      this.onWindowResizesListener = null;
    }
    this.viewHelper?.dispose?.();
    this.viewHelper = null;
    this.controls?.dispose();
    this.controls = null;
    if (this.scene) {
      this.scene.environment = null;
      this.scene.background = null;
    }
    disposeScene(this.scene);
    this.scene = null;
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.camera = null;
    this.fileLoaderMap = {} as Record<string, THREE.Loader>;
    THREE.Cache.clear();
  }
}
export default renderScene;
