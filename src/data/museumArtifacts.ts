/** 博物馆展品与分类 mock 数据（模型路径后续补齐） */

export type ArtifactCategoryId =
  | 'all'
  | 'bronze'
  | 'figurine'
  | 'ceramic'
  | 'jade'
  | 'buddhist'
  | 'textile'
  | 'coin'
  | 'scholar'
  | 'weapon';

export interface ArtifactCategory {
  id: ArtifactCategoryId;
  label: string;
}

export interface ArtifactItem {
  id: string;
  name: string;
  categoryId: Exclude<ArtifactCategoryId, 'all'>;
  period: string;
  material: string;
  site: string;
  intro: string;
  story: string;
  knowledge: string[];
  /** GLB 模型路径（相对 public） */
  modelUrl?: string;
  /** 展台上的目标高度（世界单位），用于自动缩放 */
  displayHeight?: number;
  /** 本类藏品缩略标签 */
  shortLabel: string;
}

export const NAV_ITEMS = [
  { key: 'lobby', label: '序厅' },
  { key: 'hall', label: '展厅' },
  { key: 'atlas', label: '图鉴' },
  { key: 'origin', label: '溯源' },
] as const;

export const CATEGORIES: ArtifactCategory[] = [
  { id: 'all', label: '全部' },
  { id: 'bronze', label: '青铜礼器' },
  { id: 'figurine', label: '陶俑塑像' },
  { id: 'ceramic', label: '陶瓷器皿' },
  { id: 'jade', label: '玉石珍宝' },
  { id: 'buddhist', label: '佛教造像' },
  { id: 'textile', label: '纺织服饰' },
  { id: 'coin', label: '钱币印章' },
  { id: 'scholar', label: '文房清供' },
  { id: 'weapon', label: '古代兵器' },
];

export const ARTIFACTS: ArtifactItem[] = [
  {
    id: 'runding-fangding',
    name: '乳钉纹方鼎',
    categoryId: 'bronze',
    period: '商晚期',
    material: '青铜',
    site: '河南安阳一带',
    shortLabel: '方',
    modelUrl: 'threeFile/glb/glb-1.glb',
    displayHeight: 3,
    intro:
      '乳钉纹方鼎为商代青铜礼器典型器形，器身呈长方形，双立耳、四柱足，器壁饰乳钉纹与饕餮纹带。铜绿锈色与红褐土沁交错，既见祭祀礼制之威严，亦见千年埋藏留下的时间痕迹。',
    story:
      '前世今生：它曾立于宗庙鼎火之侧，承盛牲牢以飨祖先；今日以数字形体重现展厅，让观者在凝视锈色与纹饰之间，感受青铜时代对「礼」与「器」的极致追求。',
    knowledge: [
      '方鼎多为盛放祭品的食器，方形造型象征秩序与尊贵。',
      '乳钉纹是商代青铜器常见装饰，常与兽面纹带组合出现。',
      '四足承托使器身稳定，亦便于在火上烹煮或陈设。',
    ],
  },
  {
    id: 'bronze-gu',
    name: '饕餮纹青铜觚',
    categoryId: 'bronze',
    period: '商晚期',
    material: '青铜',
    site: '河南安阳一带',
    shortLabel: '觚',
    modelUrl: 'threeFile/glb/glb-2.glb',
    displayHeight: 1.84,
    intro:
      '青铜觚为商代典型酒器，器形修长挺拔：口沿外侈如喇叭，腰部束收，圈足外撇。器身遍布青绿锈色，腰腹与圈足饰饕餮纹，并以扉棱纵向分隔，兼具礼仪威仪与铸造工艺之美。',
    story:
      '前世今生：它曾在祭祀宴飨中盛酒敬神；今日立于数字展台之上，让观者从口沿到圈足细读纹饰，感受三千年前酒礼与青铜文明交织的气息。',
    knowledge: [
      '觚属酒器，常与爵、尊等配套出现于商代礼制场合。',
      '喇叭口与束腰造型便于倾倒，也强化了纵向挺拔的视觉张力。',
      '饕餮纹与扉棱是商代青铜器常见装饰语言，象征神秘与威严。',
    ],
  },
  {
    id: 'bronze-jue',
    name: '青铜爵',
    categoryId: 'bronze',
    period: '商晚期',
    material: '青铜',
    site: '河南安阳一带',
    shortLabel: '爵',
    modelUrl: 'threeFile/glb/glb-3.glb',
    displayHeight: 1.84,
    intro:
      '青铜爵为商代典型酒器，器身一侧长流、一侧尖尾，口沿立双柱，下承三足外撇。器表青绿锈色斑驳，腹部饰弦纹与兽面纹带，造型灵动而礼仪意味浓厚。',
    story:
      '前世今生：它曾在祭祀与宴飨中斟酒敬神；今日悬于数字展台，让观者从流口到三足细察形制，感受青铜时代酒礼中的精巧与庄严。',
    knowledge: [
      '爵是商周重要酒器，常与觚、尊等配套使用。',
      '长流便于倾倒，双柱或与温酒、提持相关。',
      '三足外撇既稳固器身，也形成独特的视觉张力。',
    ],
  },
  {
    id: 'yue-wang-jian',
    name: '越王勾践剑',
    categoryId: 'weapon',
    period: '春秋晚期',
    material: '青铜（复合工艺）',
    site: '湖北江陵',
    shortLabel: '剑',
    modelUrl: 'threeFile/glb/glb-4.glb',
    displayHeight: 1.84,
    intro:
      '越王勾践剑剑身修长，纹饰精美，刃口寒光犹存。剑格嵌饰，铭文鸟篆，工艺与美学并重，被誉为「天下第一剑」。',
    story:
      '前世今生：它曾属于那位卧薪尝胆的越王；今日不以锋刃伤人，而以光影叙事，让传奇从史书走进可触摸的数字展陈。',
    knowledge: [
      '剑身菱形暗格纹体现高超表面处理技艺。',
      '鸟虫篆铭文标明「越王鸠浅（勾践）自作用剑」。',
      '出土时仍锋利如新，反映古代合金与防腐智慧。',
    ],
  },
  {
    id: 'tang-mingguang-armor',
    name: '唐代明光铠',
    categoryId: 'weapon',
    period: '唐',
    material: '钢铁甲片 / 皮革 / 织物',
    site: '长安军戎服饰传统',
    shortLabel: '铠',
    modelUrl: 'threeFile/glb/glb-14.glb',
    displayHeight: 1.84,
    intro:
      '此为盛唐风格明光铠全套：银白鳞片层叠覆身，胸前嵌圆形鎏金护心镜，纹饰繁丽；兜鍪尖顶饰宝珠纽，项护层层叠起至颔下。披膊与裙甲由矩形甲片编缀，腰束双层革带，下缘垂深蓝裾缘，甲下隐现青色衬甲，威严而华美，兼具防护与礼制象征。',
    story:
      '前世今生：它曾披于禁卫与将校之身，护心镜映日生辉，故得「明光」之名；今日以完整形制立于数字展台，让观者细读甲片编缀、护心与兜鍪，感受唐代重甲的工艺与军容气象。',
    knowledge: [
      '「明光」得名于胸背圆形护心镜，日照闪亮，既护要害也显威仪。',
      '鳞甲由小片甲叶编缀而成，兼顾活动性与防护面积。',
      '明光铠是南北朝至唐代典型重甲形制，常见于壁画与陶俑。',
    ],
  },
  {
    id: 'bingmayong',
    name: '跪射俑',
    categoryId: 'figurine',
    period: '秦',
    material: '陶',
    site: '陕西临潼',
    shortLabel: '俑',
    modelUrl: 'threeFile/glb/glb-5.glb',
    displayHeight: 1.84,
    intro:
      '跪射俑取自秦兵马俑典型姿态：右膝跪地、左腿屈蹲，双手虚握作控弓之势。身着精细甲片，发髻偏侧盘结，面容肃穆专注，将秦军纪律与写实雕塑传统凝于一身。',
    story:
      '前世今生：他曾以沉默跪守地下军阵，等待永远不会下达的射令；今日立于数字展台，让观者近观甲片与神情，感受两千年前军阵中的呼吸与秩序。',
    knowledge: [
      '跪射姿重心低稳，便于持久瞄准，反映秦军实战编成。',
      '甲衣由若干甲片编缀而成，发髻、衣褶皆刻画入微。',
      '兵马俑是研究秦代军事制度与雕塑艺术的关键资料。',
    ],
  },
  {
    id: 'tang-court-lady',
    name: '唐代彩绘仕女俑',
    categoryId: 'figurine',
    period: '唐',
    material: '彩绘陶',
    site: '陕西西安一带',
    shortLabel: '仕',
    modelUrl: 'threeFile/glb/glb-6.glb',
    displayHeight: 1.84,
    intro:
      '此俑为典型唐代仕女形象，体现唐人「以肥为美」的审美。仕女面庞丰盈，神态安详，头梳高耸单髻；身着长裙，双手拢于宽袖之中，体态优雅大方。俑身仍残留白彩与橙红色彩绘，是窥见唐代服饰与社会风气的珍贵实物。',
    story:
      '前世今生：她曾静立于贵族墓室，陪伴远行的灵魂走进另一个世界；今日走上数字展台，让盛唐女子的仪态与彩绘余晖，在光影中再次被看见。',
    knowledge: [
      '唐代仕女俑常见丰腴面相与高髻，反映开放自信的时代审美。',
      '宽袖长裙与云头履是盛唐女性服饰的重要特征。',
      '彩绘易剥落，残留颜料对研究唐代妆饰与陶俑工艺尤为珍贵。',
    ],
  },
  {
    id: 'qinghua-guan',
    name: '青花人物盖罐',
    categoryId: 'ceramic',
    period: '元明风格',
    material: '青花瓷',
    site: '景德镇窑系',
    shortLabel: '罐',
    modelUrl: 'threeFile/glb/glb-7.glb',
    displayHeight: 1.84,
    intro:
      '此器为青花盖罐，白地青花，盖顶置宝珠纽。罐颈与肩部饰花卉、锦地纹带，腹壁展开人物故事画：庭院栏杆之间，数人宽袍对语，树木云气点缀其间，下承山石与锦纹边饰，青料浓淡分明，气韵清雅。',
    story:
      '前世今生：它曾盛放珍物，立于案几与厅堂；今日以数字形体走进展厅，让观者顺着青白纹样环视一周，读出瓷上的人物、庭院与时代审美。',
    knowledge: [
      '青花以钴料在釉下绘饰，经高温一次烧成，色泽历久弥新。',
      '人物故事题材常见于元明瓷器，兼具观赏与叙事功能。',
      '盖罐器形饱满，肩部浑圆，是瓷器陈设与储物的经典样式。',
    ],
  },
  {
    id: 'jade-dragon-pendant',
    name: '玉龙佩',
    categoryId: 'jade',
    period: '战国至汉代风格',
    material: '和田玉',
    site: '中原玉器传统',
    shortLabel: '龙',
    modelUrl: 'threeFile/glb/glb-8.glb',
    displayHeight: 1.84,
    intro:
      '此佩为透雕玉龙，器身呈优雅的 S 形盘曲：龙头高昂，吻部微卷，脊饰向后舒卷；躯体纤劲，阴刻云纹、卷草随形婉转，尾端回旋收束。玉色青白温润，局部带红褐沁色，更添古意与层次。',
    story:
      '前世今生：它曾佩于腰间胸前，随人行走而轻叩衣袂；今日悬于数字展台，让观者细读龙形转折与沁色变化，感受「君子佩玉」的礼仪与审美。',
    knowledge: [
      '龙形玉佩常见于战国至汉代，象征尊贵与祥瑞。',
      'S 形曲线与透雕工艺体现古代玉工对空间与动势的把握。',
      '红褐沁色多为长期埋藏形成，是辨识古玉风貌的重要特征。',
    ],
  },
  {
    id: 'stone-seated-buddha',
    name: '石雕禅定佛坐像',
    categoryId: 'buddhist',
    period: '北魏至唐风格',
    material: '砂岩 / 石灰岩',
    site: '北方石窟造像传统',
    shortLabel: '石',
    modelUrl: 'threeFile/glb/glb-9.glb',
    displayHeight: 1.84,
    intro:
      '此像为石雕佛坐像，结跏趺坐，双手叠置于腹前作禅定印。面相圆润安详，双目微闭，耳垂修长，顶饰肉髻；衣纹于肩臂与膝间层层垂落，刀法简净而庄重，呈现石窟造像常见的静穆气质。',
    story:
      '前世今生：它曾端坐窟龛，接受香火与目光；今日以完整身躯走入数字展厅，让观者不再只见佛首残片，而能通读姿态、手印与衣褶中的信仰秩序。',
    knowledge: [
      '禅定印象征专注内观，是佛像常见手印之一。',
      '肉髻与长耳是佛陀「三十二相」中的重要标识。',
      '石窟造像风格随北朝至唐代不断演变，面相与衣纹各具时代特征。',
    ],
  },
  {
    id: 'gilt-lotus-buddha',
    name: '鎏金莲座佛坐像',
    categoryId: 'buddhist',
    period: '唐宋风格',
    material: '铜鎏金',
    site: '汉传佛教造像体系',
    shortLabel: '金',
    modelUrl: 'threeFile/glb/glb-10.glb',
    displayHeight: 1.84,
    intro:
      '此像为鎏金铜佛坐像，结跏趺坐于多层莲座之上。右手上扬施无畏印，左手仰置膝上；螺发肉髻清晰，袈裟袒右，衣褶流畅。器表呈深红褐锈色，局部仍留金彩残痕，既见庄严法相，也见岁月剥蚀的痕迹。',
    story:
      '前世今生：金光曾映照殿堂灯火，护佑信众无畏前行；今日金彩虽有剥落，数字展陈仍让莲座、手印与面容重新被凝视，续写佛教艺术的温润光泽。',
    knowledge: [
      '无畏印表示护佑与无畏，常见于说法或加持主题的造像。',
      '仰覆莲座象征清净与觉悟，是佛像台座的经典形制。',
      '鎏金铜像经长期供奉易留金痕与锈色，成为辨识历史的重要线索。',
    ],
  },
  {
    id: 'tang-qixiong-ruqun',
    name: '唐式齐胸襦裙',
    categoryId: 'textile',
    period: '唐',
    material: '丝织 / 彩绘纹样',
    site: '长安服饰传统',
    shortLabel: '襦',
    modelUrl: 'threeFile/glb/glb-13.glb',
    displayHeight: 1.84,
    intro:
      '此为盛唐风格齐胸襦裙：杏桃短襦宽袖内敛，裙腰高束至胸际，中央垂落淡蓝条幅，饰深色团花纹样，两侧素白裙面点缀同系花纹；外披浅色小花帔帛，自肩臂垂落，配桃粉长绦。色彩明丽、层次分明，尽显唐人开放华美的着装气象。',
    story:
      '前世今生：它曾随长安女子步过街市与宴席，裙裾与帔帛随风轻扬；今日以数字形体立于展台，让观者细读齐胸高腰、团花与帔帛的形制之美，感受丝绸之路时代纺织纹样与礼仪服饰的交汇。',
    knowledge: [
      '齐胸襦裙以高束裙腰拉长身形比例，是唐代女性典型穿搭。',
      '团窠花卉纹常见于丝路影响下的织绣，象征富贵与华美。',
      '帔帛披于肩臂，既为装饰，也体现盛唐服饰的流动感与礼仪感。',
    ],
  },
  {
    id: 'kaiyuan-tongbao',
    name: '开元通宝',
    categoryId: 'coin',
    period: '唐',
    material: '铜',
    site: '全国流通',
    shortLabel: '开',
    modelUrl: 'threeFile/glb/glb-11.glb',
    displayHeight: 1.2,
    intro:
      '开元通宝始铸于唐高祖武德年间，圆形方孔，周缘高起。钱文「开元通宝」对读，书风端庄有力。它不仅是唐代标准货币，更开启此后数百年「通宝」钱文传统，是认识中古货币史的关键实物。',
    story:
      '前世今生：它曾在市井驿站间流转，串联盛唐的贸易与日常生活；今日放大端详，锈色与字口仍诉说着那个开放而富庶的时代。',
    knowledge: [
      '「开元通宝」意为「开辟新纪元的通行宝货」，不一定专指唐玄宗开元年号。',
      '钱文上下右左对读，是唐代及后世钱币常见布局。',
      '圆形方孔形制延续先秦传统，象征「天圆地方」。',
    ],
  },
  {
    id: 'chongning-zhongbao',
    name: '崇宁重宝',
    categoryId: 'coin',
    period: '北宋',
    material: '铜',
    site: '北宋钱监',
    shortLabel: '崇',
    modelUrl: 'threeFile/glb/glb-12.glb',
    displayHeight: 1.2,
    intro:
      '崇宁重宝铸于宋徽宗崇宁年间，圆形方孔，体量相对厚重。钱文「崇宁重宝」点划劲健，或见瘦金风骨余韵；器表锈蚀斑驳，字口与郭缘仍清晰可辨，是北宋大钱制度下的代表性钱品。',
    story:
      '前世今生：它曾对应朝廷改币与市井物价的起伏；今日悬于展台，让观者从一枚重宝读出徽宗朝的书法审美与货币政策。',
    knowledge: [
      '「重宝」多指面值较高的大钱，有别于小平「通宝」。',
      '崇宁钱与宋徽宗时期货币改革密切相关。',
      '北宋钱文书风多样，部分精品带有浓厚的书法意味。',
    ],
  },
  {
    id: 'duan-inkstone',
    name: '端砚',
    categoryId: 'scholar',
    period: '明清风格',
    material: '端石',
    site: '广东肇庆',
    shortLabel: '砚',
    modelUrl: 'threeFile/glb/glb-15.glb',
    displayHeight: 1.2,
    intro:
      '此砚呈长方厚重之形，砚堂中部琢出光滑椭圆砚池，便于研墨蓄水。石色深紫近墨，质地细润；周缘高浮雕梅花枝干与花朵环绕砚堂，瓣蕊分明，局部点缀竹石意趣，雕工精谨。素净池面与繁丽边饰形成对照，是端砚中兼具实用与文人审美的典型样式。',
    story:
      '前世今生：它曾承接墨香与文思，梅花纹饰陪伴书斋长夜；今日走上数字展台，让观者近观砚池温润与梅枝雕琢，感受「笔墨纸砚」中最沉静的一件文化对象。',
    knowledge: [
      '端砚位列四大名砚，以石质细、发墨好著称，产于广东肇庆。',
      '梅花题材常见于文房器物，寓意清雅坚贞，契合文人品格寄托。',
      '砚堂宜平宜滑，边饰雕刻则彰显工艺与审美，两者相辅相成。',
    ],
  },
];

export function getArtifactsByCategory(
  categoryId: ArtifactCategoryId
): ArtifactItem[] {
  if (categoryId === 'all') return ARTIFACTS;
  return ARTIFACTS.filter((item) => item.categoryId === categoryId);
}
