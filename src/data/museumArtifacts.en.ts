import type { ArtifactItem } from '@/data/museumArtifacts';

/** 文物英文字段（按 id 覆盖中文原文） */
export type ArtifactEnFields = Pick<
  ArtifactItem,
  'name' | 'period' | 'material' | 'site' | 'intro' | 'story' | 'knowledge'
>;

export const ARTIFACTS_EN: Record<string, ArtifactEnFields> = {
  'runding-fangding': {
    name: 'Stud-Pattern Square Ding',
    period: 'Late Shang',
    material: 'Bronze',
    site: 'Anyang area, Henan',
    intro:
      'A classic Shang ritual ding: rectangular body, upright handles, four columnar legs, with stud bands and taotie friezes. Verdigris and earthen stains speak to both ceremonial power and centuries underground.',
    story:
      'Then & now: Once it stood by ancestral fires bearing offerings; today its digital form invites viewers to read rust and pattern as the Shang pursuit of ritual and vessel.',
    knowledge: [
      'Square ding held sacrificial food; the form signaled order and rank.',
      'Stud patterns often pair with animal-mask bands on Shang bronzes.',
      'Four legs stabilize the vessel for cooking or display.',
    ],
  },
  'bronze-gu': {
    name: 'Taotie Bronze Gu',
    period: 'Late Shang',
    material: 'Bronze',
    site: 'Anyang area, Henan',
    intro:
      'A slender Shang wine vessel: flaring trumpet mouth, constricted waist, spreading foot. Green patina covers taotie bands divided by flanges—ritual presence and casting craft in one silhouette.',
    story:
      'Then & now: It once poured wine to the gods at sacrifice; now it stands on a digital plinth so viewers can read ornament from rim to foot.',
    knowledge: [
      'Gu belonged with jue and zun in Shang wine ritual sets.',
      'The trumpet mouth and waist aid pouring and heighten vertical tension.',
      'Taotie and flanges embody mystery and authority in bronze art.',
    ],
  },
  'bronze-jue': {
    name: 'Bronze Jue',
    period: 'Late Shang',
    material: 'Bronze',
    site: 'Anyang area, Henan',
    intro:
      'A typical Shang wine jue: long spout opposite a pointed tail, twin posts on the rim, three splayed legs. Mottled green patina, string and animal-mask bands—lively form with ritual gravity.',
    story:
      'Then & now: It poured offerings at feast and sacrifice; today digital display lets viewers study spout, posts, and legs as bronze-age wine etiquette.',
    knowledge: [
      'Jue was a key Shang–Zhou wine vessel, often paired with gu and zun.',
      'The long spout pours easily; posts may relate to warming or handling.',
      'Splayed tripod legs stabilize the body and create visual tension.',
    ],
  },
  'yue-wang-jian': {
    name: 'Sword of King Goujian of Yue',
    period: 'Late Spring and Autumn',
    material: 'Bronze (composite craft)',
    site: 'Jiangling, Hubei',
    intro:
      'A long blade with fine decoration and enduring edge. Inlaid guard, bird-script inscription—craft and beauty praised as “the finest sword under heaven.”',
    story:
      'Then & now: Once owned by the king who endured hardship to reclaim his state; today it wounds with light and story, not steel.',
    knowledge: [
      'Diamond dark-lattice patterns show advanced surface treatment.',
      'Bird-worm seal script names Goujian’s self-made sword.',
      'It remained sharp when unearthed—proof of alloy and anti-corrosion skill.',
    ],
  },
  'tang-mingguang-armor': {
    name: 'Tang Mingguang Armor',
    period: 'Tang',
    material: 'Steel scales / leather / textile',
    site: 'Chang’an military dress tradition',
    intro:
      'A High Tang Mingguang suit: silver scales, gilt heart-mirrors on the chest, ornate helm with jewel finial and layered neck guards. Lamellar sleeves and skirts, double belts, deep-blue hem—protection and ceremony together.',
    story:
      'Then & now: Worn by guards and officers, heart-mirrors flashing in sun—hence “bright light”; today the full form lets viewers read scale work, mirrors, and helm.',
    knowledge: [
      '“Mingguang” names the round chest/back mirrors that flash in sunlight.',
      'Scale armor balances mobility with coverage.',
      'The type is classic from Northern Dynasties through Tang, seen in murals and figurines.',
    ],
  },
  bingmayong: {
    name: 'Kneeling Archer Figurine',
    period: 'Qin',
    material: 'Terracotta',
    site: 'Lintong, Shaanxi',
    intro:
      'A classic Terracotta Army pose: right knee down, left leg crouched, hands poised for a bow. Fine armor, offset topknot, solemn face—Qin discipline cast in clay.',
    story:
      'Then & now: He once knelt in an underground formation awaiting an order never given; today viewers can read every scale and expression up close.',
    knowledge: [
      'The kneeling stance lowers the center for steady aiming.',
      'Armor plaques, hair, and folds are carved with care.',
      'The army is key evidence for Qin military and sculptural art.',
    ],
  },
  'tang-court-lady': {
    name: 'Tang Painted Court Lady',
    period: 'Tang',
    material: 'Painted terracotta',
    site: 'Xi’an area, Shaanxi',
    intro:
      'A classic Tang lady embodying fuller beauty ideals: plump face, calm gaze, tall single topknot, long skirt, hands gathered in wide sleeves. Traces of white and orange paint remain—rare clues to dress and taste.',
    story:
      'Then & now: She once stood in a noble tomb accompanying a soul; today her bearing and remaining paint are seen again in digital light.',
    knowledge: [
      'Full faces and high knots mark Tang’s open, confident aesthetic.',
      'Wide sleeves, long skirts, and cloud-toe shoes define High Tang dress.',
      'Fragile pigments make surviving paint especially precious.',
    ],
  },
  'qinghua-guan': {
    name: 'Blue-and-White Figural Covered Jar',
    period: 'Yuan–Ming style',
    material: 'Blue-and-white porcelain',
    site: 'Jingdezhen kiln tradition',
    intro:
      'A covered jar with jewel finial: floral and brocade bands at neck and shoulder; on the body, figures converse among railings, trees, and clouds above rocks and borders—cobalt light and dark in elegant rhythm.',
    story:
      'Then & now: It once held treasures on tables and in halls; today viewers circle the blue-white narrative of figures, courtyards, and taste.',
    knowledge: [
      'Underglaze cobalt is fired once at high heat for lasting color.',
      'Figural stories were popular on Yuan–Ming wares—ornament and narrative.',
      'The full covered jar is a classic display and storage form.',
    ],
  },
  'jade-dragon-pendant': {
    name: 'Jade Dragon Pendant',
    period: 'Warring States to Han style',
    material: 'Hetian jade',
    site: 'Central Plains jade tradition',
    intro:
      'An openwork S-curved dragon: raised head, rolled snout, flowing crest; slim body with cloud and scroll engraving, coiled tip. Warm blue-white jade with reddish-brown stains adds age and depth.',
    story:
      'Then & now: Once worn at waist or chest; today digital display invites close reading of turns and stains—“the gentleman wears jade.”',
    knowledge: [
      'Dragon pendants signaled rank and auspicious power from Warring States to Han.',
      'S-curves and openwork show mastery of space and motion.',
      'Red-brown stains often form in burial and help identify ancient jade character.',
    ],
  },
  'stone-seated-buddha': {
    name: 'Stone Seated Buddha in Meditation',
    period: 'Northern Wei to Tang style',
    material: 'Sandstone / limestone',
    site: 'Northern cave temple tradition',
    intro:
      'A seated Buddha in lotus posture with meditation mudra. Round serene face, half-closed eyes, long earlobes, ushnisha; drapery falls in calm layers—the quiet presence of cave sculpture.',
    story:
      'Then & now: Once it received incense in a niche; today the full figure lets viewers read posture, mudra, and folds—not only a severed head.',
    knowledge: [
      'The meditation mudra signals inward focus.',
      'Ushnisha and long ears are among the Buddha’s thirty-two marks.',
      'Face and drapery styles shift from Northern Dynasties to Tang.',
    ],
  },
  'gilt-lotus-buddha': {
    name: 'Gilt Buddha on Lotus Throne',
    period: 'Tang–Song style',
    material: 'Gilt bronze',
    site: 'Chinese Buddhist image tradition',
    intro:
      'A gilt bronze Buddha seated on a multi-tier lotus: right hand in abhaya mudra, left open on the knee; clear snail curls and ushnisha, bare right shoulder, flowing robes. Deep rust with gold traces—solemn form marked by time.',
    story:
      'Then & now: Gold once caught temple lamplight; even worn, digital display restores gaze upon lotus, mudra, and face.',
    knowledge: [
      'Abhaya mudra offers protection and fearlessness.',
      'Lotus thrones symbolize purity and awakening.',
      'Gold remnants and rust are historical clues of long worship.',
    ],
  },
  'tang-qixiong-ruqun': {
    name: 'Tang High-Waist Ruqun',
    period: 'Tang',
    material: 'Silk / painted pattern',
    site: 'Chang’an dress tradition',
    intro:
      'High Tang chest-high ruqun: apricot short jacket with restrained wide sleeves, skirt tied at the chest with a pale-blue panel of dark roundels, white side panels, light floral shawl and peach ribbons—bright layers of an open age.',
    story:
      'Then & now: It once moved through Chang’an streets and banquets; today viewers can read high waist, roundels, and shawl as Silk Road textile meets ritual dress.',
    knowledge: [
      'Chest-high skirts elongate the silhouette—classic Tang women’s wear.',
      'Roundel florals reflect Silk Road taste and prosperity.',
      'The shawl on shoulders adds flow and ceremonial grace.',
    ],
  },
  'kaiyuan-tongbao': {
    name: 'Kaiyuan Tongbao Coin',
    period: 'Tang',
    material: 'Copper',
    site: 'Empire-wide circulation',
    intro:
      'Cast from the Wude reign of Gaozu: round with square hole and raised rim. The four characters read in paired order in a firm script. A Tang standard coin that began centuries of “tongbao” legend.',
    story:
      'Then & now: It once moved through markets and posts of a prosperous empire; enlarged today, rust and strokes still speak of that open age.',
    knowledge: [
      '“Kaiyuan tongbao” means “circulating treasure of a new era,” not only Xuanzong’s Kaiyuan reign.',
      'Top-bottom-right-left reading is common on Tang and later coins.',
      'Round coin, square hole echoes “heaven round, earth square.”',
    ],
  },
  'chongning-zhongbao': {
    name: 'Chongning Zhongbao Coin',
    period: 'Northern Song',
    material: 'Copper',
    site: 'Northern Song mints',
    intro:
      'Cast in Huizong’s Chongning years: round with square hole, relatively heavy. Bold strokes may echo slender-gold style; mottled rust still leaves characters and rims readable—a large-denomination Song type.',
    story:
      'Then & now: It tracked currency reforms and market prices; today one heavy coin reveals Huizong-era calligraphy and policy.',
    knowledge: [
      '“Zhongbao” often marks higher-value large coins versus small “tongbao.”',
      'Chongning issues link closely to Huizong’s monetary reforms.',
      'Northern Song legends often carry strong calligraphic character.',
    ],
  },
  'duan-inkstone': {
    name: 'Duan Inkstone',
    period: 'Ming–Qing style',
    material: 'Duan stone',
    site: 'Zhaoqing, Guangdong',
    intro:
      'A thick rectangular inkstone with a smooth oval well for grinding and water. Deep purple near-ink stone, fine and moist; high-relief plum branches ring the well with bamboo-and-rock accents—utility meeting literati taste.',
    story:
      'Then & now: It once held ink and thought through long nights; today viewers can read the quiet well and carved plum of the Four Treasures.',
    knowledge: [
      'Duan ranks among the four famous inkstones for fine grain and ink response.',
      'Plum motifs suit the study—elegance and steadfast character.',
      'A smooth well serves use; carved borders show craft and taste.',
    ],
  },
};
