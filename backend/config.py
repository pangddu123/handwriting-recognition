COMMON_CHARS = list(
    "的一是不了人我在有他这中大来上个国到说们为子和你地出会也时要就可以对生能而那得于着下自之年过发后作里用道行所然家种事成方多经么去法学如都同现当没动面起看定天分还进好小部其些主样理心她本前开但因只从想实日军三已老关点正业外将两高间由问很最重并物手应战向头文体政美相见被利什二等产或新己制身果加西斯月话合回特代内信表化老给世位次度门任常先海通教儿原东声提立及比员解水名真论处走义各入几口认条平系气题活尔更别打女变四神总何电数安少报才结反受目太量再感建务做接必场件计管期市直德资命山金指克干排满西增则完格思传望族群底达几走约支识流层且住参差异适专改断"
)

HARDWARE_CONFIG = {
    "work_area_width_mm": 200,
    "work_area_height_mm": 200,
    "writing_speed_mm_per_min": 1000,
    "z_pen_up_mm": 5,
    "z_pen_down_mm": 0,
}

GRID_SIZE = {
    "width": 100,
    "height": 100,
}

DEFAULT_PORT = 5000

OCR_CONFIG = {
    "use_gpu": True,
    "lang": "ch",
    "det_limit_side_len": 960,
    "det_db_thresh": 0.3,
    "det_db_box_thresh": 0.5,
}

IMAGE_PROCESS_CONFIG = {
    "target_size": 100,
    "binary_block_size": 15,
    "binary_c_constant": 10,
    "denoise_strength": 5,
    "skeleton_min_branch_length": 5,
}
