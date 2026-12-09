(function (APP) {
  'use strict';
  /* Plant knowledge used by the plant sheet, season timeline, bed planner and pest library.
     These are general gardening guidelines (starter estimates), not site-specific advice. */
  var P = APP.plants = {};

  P.emoji = { tomato:'🍅', pepper:'🫑', eggplant:'🍆', potato:'🥔', 'green-bean':'🫛', pea:'🫛', cucumber:'🥒', zucchini:'🥒', 'winter-squash':'🎃', watermelon:'🍉', broccoli:'🥦', cabbage:'🥬', kale:'🥬', cauliflower:'🥦', 'brussels-sprout':'🥬', carrot:'🥕', celery:'🌿', lettuce:'🥬', spinach:'🌿', beet:'🌱', chard:'🌱', onion:'🧅', garlic:'🧄', 'sweet-corn':'🌽', okra:'🌱' };
  P.icon = function (id) { return P.emoji[id] || '🌱'; };

  // Weeks to start seed indoors before the transplant date (0 = direct sow).
  P.indoorWeeks = { tomato:6, pepper:8, eggplant:8, broccoli:5, cabbage:5, cauliflower:5, kale:4, 'brussels-sprout':6, celery:8, onion:8 };
  // Typical days a crop keeps producing once harvest begins.
  P.harvestDays = { tomato:60, pepper:45, eggplant:45, cucumber:40, zucchini:50, 'green-bean':28, pea:21, broccoli:14, cabbage:21, kale:90, cauliflower:10, 'brussels-sprout':40, carrot:30, celery:30, lettuce:21, spinach:21, beet:30, chard:90, onion:14, garlic:14, potato:21, 'winter-squash':14, watermelon:21, 'sweet-corn':14, okra:60 };
  P.rowIn = { tomato:36, pepper:24, eggplant:30, potato:30, 'green-bean':24, pea:24, cucumber:48, zucchini:48, 'winter-squash':72, watermelon:72, broccoli:30, cabbage:30, kale:24, cauliflower:30, 'brussels-sprout':30, carrot:12, celery:24, lettuce:12, spinach:12, beet:12, chard:18, onion:12, garlic:12, 'sweet-corn':30, okra:36 };
  P.depthIn = { tomato:.25, pepper:.25, eggplant:.25, potato:4, 'green-bean':1, pea:1, cucumber:1, zucchini:1, 'winter-squash':1, watermelon:1, broccoli:.25, cabbage:.25, kale:.5, cauliflower:.25, 'brussels-sprout':.25, carrot:.25, celery:.125, lettuce:.125, spinach:.5, beet:.5, chard:.5, onion:.5, garlic:2, 'sweet-corn':1.5, okra:.5 };
  P.light = { full:'Full sun (6+ hours)', part:'Part sun (4–6 hours)', shade:'Tolerates shade (2–4 hours)' };

  // Good neighbours (symmetric) and plants to keep apart (symmetric).
  var good = {
    tomato:['carrot','lettuce','onion','garlic','pepper'], pepper:['carrot','onion','tomato','okra'], eggplant:['green-bean','pepper','okra'],
    potato:['green-bean','cabbage','sweet-corn'], 'green-bean':['carrot','cucumber','potato','sweet-corn','eggplant','beet'], pea:['carrot','cucumber','lettuce','spinach','sweet-corn'],
    cucumber:['green-bean','pea','lettuce','sweet-corn','okra'], zucchini:['green-bean','sweet-corn','onion'], 'winter-squash':['sweet-corn','green-bean'], watermelon:['sweet-corn'],
    broccoli:['onion','beet','celery','lettuce'], cabbage:['onion','beet','celery','potato'], kale:['onion','beet','celery'], cauliflower:['celery','onion','beet'], 'brussels-sprout':['onion','celery'],
    carrot:['onion','pea','lettuce','tomato','garlic'], celery:['broccoli','cabbage','cauliflower','onion'], lettuce:['carrot','cucumber','onion','pea','beet'], spinach:['pea'], beet:['onion','broccoli','cabbage','lettuce'], chard:['onion'], onion:['carrot','beet','lettuce','tomato','pepper'], garlic:['tomato','carrot','beet'], 'sweet-corn':['green-bean','cucumber','winter-squash','zucchini','pea'], okra:['pepper','eggplant','cucumber']
  };
  var bad = {
    tomato:['broccoli','cabbage','kale','cauliflower','brussels-sprout','potato','sweet-corn'], pepper:['broccoli','cabbage','cauliflower'], eggplant:['potato'],
    potato:['tomato','eggplant','cucumber','zucchini','winter-squash'], 'green-bean':['onion','garlic'], pea:['onion','garlic'], cucumber:['potato'], zucchini:['potato'], 'winter-squash':['potato'], watermelon:['potato'],
    carrot:['celery'], beet:['green-bean'], onion:['green-bean','pea'], garlic:['green-bean','pea']
  };
  function closure(map) { var out = {}; Object.keys(map).forEach(function (a) { map[a].forEach(function (b) { (out[a] = out[a] || {})[b] = 1; (out[b] = out[b] || {})[a] = 1; }); }); Object.keys(out).forEach(function (k) { out[k] = Object.keys(out[k]); }); return out; }
  P.good = closure(good); P.bad = closure(bad);
  P.neighbours = function (id) { return { good: P.good[id] || [], bad: P.bad[id] || [] }; };

  // Pest, disease and disorder library. `affects` lists plant families, crop ids, or '*'.
  P.problems = [
    { id:'aphids', type:'pest', emoji:'🐛', name:'Aphids', affects:['*'], season:'Spring and early summer',
      symptoms:'Clusters of small soft green, black or gray insects on new growth and leaf undersides; curled or sticky leaves.',
      confirm:'Look under young leaves and along tender stems. A sticky residue (honeydew) and ants climbing the plant are common clues.',
      control:'Rinse off with a strong water spray, wipe off colonies, and protect lady beetles and lacewings. Insecticidal soap can help on heavy infestations.',
      prevent:'Avoid heavy nitrogen feeding, plant small flowers for beneficial insects, and check new growth weekly.' },
    { id:'hornworm', type:'pest', emoji:'🐛', name:'Tomato hornworm', affects:['tomato','pepper','eggplant','potato'], season:'Mid to late summer',
      symptoms:'Large green caterpillars with a horn strip whole branches and chew fruit; dark droppings on lower leaves.',
      confirm:'Check at dusk or with a flashlight; look for dark pellets (frass) beneath stripped stems.',
      control:'Hand-pick and remove. Leave caterpillars with white rice-like cocoons attached, which are parasitized by beneficial wasps.',
      prevent:'Till or turn the soil in fall to expose overwintering pupae; scout every few days in midsummer.' },
    { id:'cabbageworm', type:'pest', emoji:'🐛', name:'Cabbage worms & loopers', affects:['Brassica'], season:'Spring through fall',
      symptoms:'Ragged holes in leaves, green droppings, and pale butterflies fluttering over the bed.',
      confirm:'Inspect leaf undersides and the heart of the plant for velvety green caterpillars.',
      control:'Hand-pick, or use Bt (Bacillus thuringiensis) on young caterpillars following label directions.',
      prevent:'Cover plants with insect netting from transplanting, and rotate brassicas each year.' },
    { id:'flea-beetle', type:'pest', emoji:'🪲', name:'Flea beetles', affects:['Brassica','eggplant','potato','tomato','pepper','spinach','beet','chard'], season:'Spring, especially on seedlings',
      symptoms:'Dozens of tiny round “shot holes” in leaves; small black beetles that jump when disturbed.',
      confirm:'Tap the plant over white paper and watch for hopping specks.',
      control:'Use row cover, keep seedlings watered, and consider trap crops. Healthy larger plants tolerate cosmetic damage.',
      prevent:'Delay planting slightly, mulch heavily, and cover young transplants until they size up.' },
    { id:'colorado-beetle', type:'pest', emoji:'🪲', name:'Colorado potato beetle', affects:['potato','eggplant','tomato'], season:'Late spring to midsummer',
      symptoms:'Yellow-orange beetles with black stripes and plump red larvae skeletonize leaves; orange egg clusters underneath.',
      confirm:'Look for yellow-orange egg clusters on leaf undersides.',
      control:'Hand-pick adults and larvae, crush eggs, and rotate crops to a new bed.',
      prevent:'Rotate nightshades at least three years and mulch with straw to slow adults.' },
    { id:'vine-borer', type:'pest', emoji:'🐛', name:'Squash vine borer', affects:['zucchini','winter-squash'], season:'Early to midsummer',
      symptoms:'Plants suddenly wilt in the heat of the day; sawdust-like frass at the base of the stem.',
      confirm:'Look for a small hole and orange-brown frass near the crown.',
      control:'Slit the stem lengthwise to remove the grub, then bury the wounded stem to re-root.',
      prevent:'Cover young plants until flowering, plant a second crop in midsummer, and remove spent vines.' },
    { id:'cucumber-beetle', type:'pest', emoji:'🪲', name:'Cucumber beetles', affects:['Cucurbit'], season:'Late spring to summer',
      symptoms:'Yellow beetles with stripes or spots chew leaves and flowers and spread bacterial wilt.',
      confirm:'Check flowers and young leaves in the morning when beetles are sluggish.',
      control:'Shake into soapy water, use row cover until flowering, and remove wilted plants promptly.',
      prevent:'Plant resistant varieties and delay planting slightly past peak beetle emergence.' },
    { id:'squash-bug', type:'pest', emoji:'🪲', name:'Squash bugs', affects:['zucchini','winter-squash','cucumber'], season:'Summer',
      symptoms:'Flat gray-brown bugs and bronze egg clusters on leaves; leaves yellow, then wilt and turn crispy.',
      confirm:'Check leaf undersides for clusters of bronze eggs.',
      control:'Scrape or tape off egg clusters, hand-pick adults, and trap beneath boards at night.',
      prevent:'Clean up debris in fall and rotate crops.' },
    { id:'slugs', type:'pest', emoji:'🐌', name:'Slugs & snails', affects:['*'], season:'Wet spring and fall',
      symptoms:'Irregular holes in leaves and seedlings eaten overnight; silvery slime trails.',
      confirm:'Go out after dark or after rain with a flashlight.',
      control:'Hand-pick, use beer or board traps, and use iron-phosphate bait if needed.',
      prevent:'Water in the morning, remove hiding places, and leave space around seedlings.' },
    { id:'leaf-miner', type:'pest', emoji:'🪰', name:'Leaf miners', affects:['spinach','beet','chard'], season:'Spring',
      symptoms:'Winding tan tunnels or blotches inside leaves.',
      confirm:'Hold a leaf to the light; tiny larvae are visible in the tunnels.',
      control:'Remove and bag affected leaves; cover crops with row cover.',
      prevent:'Cover from sowing and rotate beds.' },
    { id:'carrot-fly', type:'pest', emoji:'🪰', name:'Carrot rust fly', affects:['carrot','celery'], season:'Spring and late summer',
      symptoms:'Rusty tunnels in roots and wilting foliage.',
      confirm:'Pull a carrot and look for dark tunnels in the root.',
      control:'Harvest affected roots early and discard them.',
      prevent:'Cover with fine mesh, sow thinly (thinning releases scent) and plant alongside onions.' },
    { id:'thrips', type:'pest', emoji:'🪰', name:'Onion thrips', affects:['onion','garlic'], season:'Hot, dry summer',
      symptoms:'Silvery streaks and flecks on leaves; tips turn brown and bulbs stay small.',
      confirm:'Peel back leaf bases and look for tiny slender insects.',
      control:'Rinse foliage, keep plants watered, and use insecticidal soap on heavy infestations.',
      prevent:'Mulch, avoid planting next to dry grain fields, and rotate beds.' },
    { id:'earworm', type:'pest', emoji:'🐛', name:'Corn earworm', affects:['sweet-corn','tomato'], season:'Midsummer',
      symptoms:'Caterpillars feeding at the tip of ears and boring into tomato fruit.',
      confirm:'Open a few ear tips; look for frass at the silks.',
      control:'Hand-pick and trim damaged tips; apply Bt in silks following label directions.',
      prevent:'Plant early, choose tight-husked varieties, and till in fall.' },
    { id:'powdery-mildew', type:'disease', emoji:'🍄', name:'Powdery mildew', affects:['Cucurbit','pea'], season:'Late summer',
      symptoms:'White powdery patches on leaf surfaces; leaves yellow and die early.',
      confirm:'White coating that wipes off with a finger on the upper leaf surface.',
      control:'Remove badly affected leaves, improve airflow, and use a sulfur or potassium-bicarbonate spray labeled for edibles.',
      prevent:'Choose resistant varieties, space plants, and water at soil level in the morning.' },
    { id:'downy-mildew', type:'disease', emoji:'🍄', name:'Downy mildew', affects:['Cucurbit','lettuce','spinach','Brassica'], season:'Cool, humid weather',
      symptoms:'Yellow angular patches on top of leaves with gray-purple fuzz underneath.',
      confirm:'Check leaf undersides in the morning for fuzzy growth.',
      control:'Remove infected leaves, improve airflow, and avoid overhead watering.',
      prevent:'Use resistant varieties, rotate crops, and space plants well.' },
    { id:'early-blight', type:'disease', emoji:'🍂', name:'Early blight', affects:['tomato','potato','pepper','eggplant'], season:'Warm, humid summer',
      symptoms:'Dark spots with concentric “target” rings on lower leaves that spread upward; leaves yellow and drop.',
      confirm:'Concentric rings in the spots help distinguish it from other leaf spots.',
      control:'Remove lower infected leaves, mulch, and use a copper or biological fungicide labeled for edibles.',
      prevent:'Rotate three years, stake plants, water at the base, and clean up debris.' },
    { id:'late-blight', type:'disease', emoji:'⚠️', name:'Late blight', affects:['tomato','potato'], season:'Cool, wet weather',
      symptoms:'Greasy dark blotches on leaves and stems with white fuzz underneath; fruit develops firm brown patches; plants collapse in days.',
      confirm:'It spreads very fast in cool, wet weather. Contact your extension office to confirm.',
      control:'Remove and bag (do not compost) infected plants immediately to protect neighbors.',
      prevent:'Choose resistant varieties, space for airflow, and avoid wetting foliage.' },
    { id:'septoria', type:'disease', emoji:'🍂', name:'Septoria leaf spot', affects:['tomato'], season:'Wet summer',
      symptoms:'Many small round spots with dark borders and gray centers on lower leaves.',
      confirm:'Tiny black specks in the centers of the spots.',
      control:'Remove affected leaves, mulch, and use fungicide labeled for edibles if severe.',
      prevent:'Rotate, stake, and water at soil level.' },
    { id:'blossom-end-rot', type:'disorder', emoji:'🟤', name:'Blossom end rot', affects:['tomato','pepper','zucchini','winter-squash','watermelon'], season:'Early fruiting',
      symptoms:'Sunken dark leathery patch on the bottom of fruit.',
      confirm:'It affects the blossom end only and is linked to uneven watering, not a pest.',
      control:'Water deeply and evenly, mulch, and remove affected fruit.',
      prevent:'Keep soil moisture steady and test soil before adding calcium.' },
    { id:'clubroot', type:'disease', emoji:'🍄', name:'Clubroot', affects:['Brassica'], season:'Acidic, wet soil',
      symptoms:'Stunted, wilting plants with swollen, distorted roots.',
      confirm:'Pull a plant and look for galls on the roots.',
      control:'Remove and discard infected plants and roots; do not compost.',
      prevent:'Keep soil pH near 7, rotate brassicas at least four years, and buy clean transplants.' },
    { id:'damping-off', type:'disease', emoji:'🍄', name:'Damping off', affects:['*'], season:'Seedling stage',
      symptoms:'Seedlings collapse at the soil line; stems look pinched and water-soaked.',
      confirm:'Seedlings that were healthy fall over within a day or two.',
      control:'Discard affected seedlings, improve airflow, and let the soil surface dry between waterings.',
      prevent:'Use clean pots and fresh seed-starting mix; avoid overwatering and overcrowding.' },
    { id:'bacterial-wilt', type:'disease', emoji:'🥀', name:'Bacterial wilt', affects:['Cucurbit'], season:'After cucumber beetle activity',
      symptoms:'Vines wilt suddenly and do not recover overnight.',
      confirm:'Cut a stem; sticky strings appear when you pull the cut ends apart.',
      control:'Remove and discard infected plants and control cucumber beetles.',
      prevent:'Protect seedlings from beetles and rotate crops.' },
    { id:'bolting', type:'disorder', emoji:'🌡️', name:'Bolting', affects:['lettuce','spinach','Brassica','celery','chard'], season:'Hot weather and long days',
      symptoms:'Plants send up a flower stalk; leaves turn bitter.',
      confirm:'Central stalk elongates quickly in warm weather.',
      control:'Harvest immediately; pull plants and re-sow with shade.',
      prevent:'Plant at cooler times, use shade cloth, choose bolt-resistant varieties, and water consistently.' }
  ];
  P.problemsFor = function (cropId) {
    var crop = APP.data.crops.find(function (c) { return c.id === cropId; }), family = crop && crop.family;
    return P.problems.filter(function (p) { return p.affects.indexOf('*') >= 0 || p.affects.indexOf(cropId) >= 0 || (family && p.affects.indexOf(family) >= 0); });
  };
  P.typeLabel = { pest:'Pest', disease:'Disease', disorder:'Growing problem' };
}(window.APP));
