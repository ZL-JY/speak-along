"""Build the Mandarin syllable table used by the Chinese near-sound engine.

The table keeps one common Simplified Chinese character for every tone-free
pinyin syllable in Unihan. Characters are ranked by GB2312 coverage, the
``kHanyuPinlu`` pronunciation frequency, school grade level and stroke count,
with a small reviewed override list for the syllables used most often by the
English-to-Mandarin transliterator.

Usage: python tools/build-mandarin-syllables.py build/Unihan-17.0.0.zip
"""

import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path

# Reviewed choices for syllables that appear in common English transliterations.
# The value must be read with the syllable key when the character stands alone.
OVERRIDES = {
    "a": "阿", "ai": "艾", "an": "安", "ang": "昂", "ao": "奥",
    "ba": "巴", "bai": "拜", "ban": "班", "bang": "邦", "bao": "包",
    "bei": "贝", "ben": "本", "beng": "崩", "bi": "比", "bian": "边",
    "biao": "标", "bie": "别", "bin": "宾", "bing": "冰", "bo": "伯",
    "bu": "布", "ca": "察", "cai": "蔡", "can": "坎", "cang": "仓",
    "cao": "曹", "ce": "策", "cen": "岑", "ceng": "曾", "cha": "查",
    "chai": "柴", "chan": "钱", "chang": "昌", "chao": "乔", "che": "彻",
    "chen": "琴", "cheng": "程", "chi": "奇", "chong": "琼", "chou": "丘",
    "chu": "楚", "chuan": "川", "chuang": "窗", "chui": "吹", "chun": "春",
    "chuo": "绰", "ci": "茨", "cong": "聪", "cou": "凑", "cu": "楚",
    "cuan": "窜", "cui": "崔", "cun": "村", "cuo": "措",
    "da": "达", "dai": "戴", "dan": "丹", "dang": "当", "dao": "道",
    "de": "德", "dei": "得", "deng": "登", "di": "迪", "dian": "点",
    "diao": "刁", "die": "迭", "ding": "丁", "diu": "丢", "dong": "东",
    "dou": "都", "du": "杜", "duan": "段", "dui": "对", "dun": "顿",
    "duo": "多", "e": "呃", "ei": "诶", "en": "恩", "eng": "亨",
    "er": "尔", "fa": "法", "fan": "范", "fang": "方", "fei": "菲",
    "fen": "芬", "feng": "冯", "fo": "佛", "fou": "否", "fu": "弗",
    "ga": "加", "gai": "盖", "gan": "甘", "gang": "冈", "gao": "高",
    "ge": "格", "gei": "给", "gen": "根", "geng": "庚", "gong": "贡",
    "gou": "够", "gu": "古", "gua": "瓜", "guai": "怪", "guan": "关",
    "guang": "光", "gui": "圭", "gun": "贡", "guo": "郭",
    "ha": "哈", "hai": "海", "han": "汉", "hang": "杭", "hao": "豪",
    "he": "赫", "hei": "黑", "hen": "亨", "heng": "恒", "hong": "洪",
    "hou": "侯", "hu": "胡", "hua": "华", "huai": "怀", "huan": "华",
    "huang": "黄", "hui": "惠", "hun": "洪", "huo": "霍",
    "ji": "吉", "jia": "加", "jian": "简", "jiang": "江", "jiao": "焦",
    "jie": "杰", "jin": "金", "jing": "京", "jiong": "炯", "jiu": "久",
    "ju": "朱", "juan": "娟", "jue": "爵", "jun": "军",
    "ka": "卡", "kai": "凯", "kan": "坎", "kang": "康", "kao": "考",
    "ke": "克", "ken": "肯", "keng": "肯", "kong": "孔", "kou": "寇",
    "ku": "库", "kua": "夸", "kuai": "快", "kuan": "宽", "kuang": "匡",
    "kui": "奎", "kun": "昆", "kuo": "阔",
    "la": "拉", "lai": "莱", "lan": "兰", "lang": "朗", "lao": "劳",
    "le": "勒", "lei": "雷", "leng": "冷", "li": "里", "lia": "俩",
    "lian": "连", "liang": "梁", "liao": "廖", "lie": "列", "lin": "林",
    "ling": "灵", "liu": "刘", "long": "朗", "lou": "喽", "lu": "鲁",
    "luan": "栾", "lun": "伦", "luo": "罗", "lv": "吕", "lve": "略",
    "ma": "马", "mai": "迈", "man": "曼", "mang": "芒", "mao": "毛",
    "me": "么", "mei": "梅", "men": "门", "meng": "蒙", "mi": "米",
    "mian": "缅", "miao": "缪", "mie": "灭", "min": "明", "ming": "明",
    "miu": "缪", "mo": "默", "mou": "谋", "mu": "姆",
    "na": "纳", "nai": "奈", "nan": "南", "nang": "囊", "nao": "闹",
    "ne": "讷", "nei": "内", "nen": "嫩", "neng": "能", "ni": "尼",
    "nian": "尼", "niang": "娘", "niao": "鸟", "nie": "涅", "nin": "宁",
    "ning": "宁", "niu": "纽", "nong": "农", "nou": "诺", "nu": "努",
    "nuan": "暖", "nuo": "诺", "nv": "女", "nve": "虐",
    "o": "哦", "ou": "欧", "pa": "帕", "pai": "派", "pan": "潘",
    "pang": "庞", "pao": "炮", "pei": "佩", "pen": "彭", "peng": "彭",
    "pi": "皮", "pian": "片", "piao": "飘", "pie": "撇", "pin": "平",
    "ping": "平", "po": "珀", "pou": "剖", "pu": "普",
    "qi": "奇", "qia": "恰", "qian": "钱", "qiang": "强", "qiao": "乔",
    "qie": "切", "qin": "钦", "qing": "青", "qiong": "琼", "qiu": "丘",
    "qu": "曲", "quan": "全", "que": "却", "qun": "群",
    "ran": "兰", "rang": "让", "rao": "饶", "re": "热", "ren": "伦",
    "reng": "仍", "ri": "日", "rong": "荣", "rou": "罗", "ru": "如",
    "ruan": "阮", "rui": "瑞", "run": "伦", "ruo": "若",
    "sa": "萨", "sai": "赛", "san": "桑", "sang": "桑", "sao": "索",
    "se": "瑟", "sen": "森", "seng": "僧", "sha": "沙", "shai": "晒",
    "shan": "山", "shang": "尚", "shao": "肖", "she": "社", "shen": "申",
    "sheng": "圣", "shi": "什", "shou": "修", "shu": "舒", "shua": "刷",
    "shuai": "帅", "shuan": "栓", "shuang": "双", "shui": "水", "shun": "顺",
    "shuo": "朔", "si": "斯", "song": "宋", "sou": "索", "su": "苏",
    "suan": "孙", "sui": "隋", "sun": "孙", "suo": "索",
    "ta": "塔", "tai": "泰", "tan": "坦", "tang": "唐", "tao": "陶",
    "te": "特", "teng": "滕", "ti": "提", "tian": "田", "tiao": "乔",
    "tie": "铁", "ting": "汀", "tong": "通", "tou": "图", "tu": "图",
    "tuan": "团", "tui": "推", "tun": "吞", "tuo": "托",
    "wa": "瓦", "wai": "外", "wan": "万", "wang": "王", "wei": "维",
    "wen": "文", "weng": "翁", "wo": "沃", "wu": "伍",
    "xi": "希", "xia": "夏", "xian": "先", "xiang": "香", "xiao": "肖",
    "xie": "谢", "xin": "辛", "xing": "星", "xiong": "雄", "xiu": "休",
    "xu": "许", "xuan": "宣", "xue": "薛", "xun": "勋",
    "ya": "亚", "yan": "延", "yang": "扬", "yao": "尧", "ye": "耶",
    "yi": "伊", "yin": "因", "ying": "英", "yo": "哟", "yong": "永",
    "you": "尤", "yu": "尤", "yuan": "元", "yue": "悦", "yun": "云",
    "za": "扎", "zai": "再", "zan": "赞", "zang": "藏", "zao": "藻",
    "ze": "泽", "zei": "贼", "zen": "增", "zeng": "增", "zha": "扎",
    "zhai": "债", "zhan": "詹", "zhang": "张", "zhao": "赵", "zhe": "哲",
    "zhen": "珍", "zheng": "郑", "zhi": "治", "zhong": "钟", "zhou": "周",
    "zhu": "朱", "zhua": "抓", "zhuai": "拽", "zhuan": "庄", "zhuang": "庄",
    "zhui": "追", "zhun": "准", "zhuo": "卓", "zi": "兹", "zong": "宗",
    "zou": "邹", "zu": "祖", "zuan": "钻", "zui": "最", "zun": "尊",
    "zuo": "佐",
}


def strip_tone(value: str) -> str:
    decomposed = unicodedata.normalize("NFD", value)
    plain = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return plain.replace("ü", "v").replace("Ü", "V").lower()


def load_zip(path: Path):
    primary, pinlu, grades, strokes, gb0, gb1 = {}, {}, {}, {}, set(), set()
    with zipfile.ZipFile(path) as archive:
        for line in archive.read("Unihan_Readings.txt").decode("utf-8").splitlines():
            fields = line.split("\t")
            if len(fields) != 3:
                continue
            code, field, value = fields
            char = chr(int(code[2:], 16))
            if field == "kMandarin":
                primary[char] = strip_tone(value.split()[0])
            elif field == "kHanyuPinlu":
                counts = {}
                for match in re.finditer(r"([^\s()]+)\((\d+)\)", value):
                    counts[strip_tone(match.group(1))] = int(match.group(2))
                if counts:
                    pinlu[char] = counts
        for line in archive.read("Unihan_DictionaryLikeData.txt").decode("utf-8").splitlines():
            fields = line.split("\t")
            if len(fields) != 3:
                continue
            code, field, value = fields
            if field == "kGradeLevel":
                grades[chr(int(code[2:], 16))] = int(value)
        for line in archive.read("Unihan_IRGSources.txt").decode("utf-8").splitlines():
            fields = line.split("\t")
            if len(fields) != 3 or fields[1] != "kTotalStrokes":
                continue
            strokes[chr(int(fields[0][2:], 16))] = min(int(part) for part in fields[2].split())
        for line in archive.read("Unihan_OtherMappings.txt").decode("utf-8").splitlines():
            fields = line.split("\t")
            if len(fields) != 3:
                continue
            code, field = fields[0], fields[1]
            char = chr(int(code[2:], 16))
            if field == "kGB0":
                gb0.add(char)
            elif field == "kGB1":
                gb1.add(char)
    return primary, pinlu, grades, strokes, gb0, gb1


def main():
    if len(sys.argv) != 2:
        raise SystemExit("usage: build-mandarin-syllables.py <Unihan.zip>")
    archive_path = Path(sys.argv[1])
    destination = Path(__file__).resolve().parents[1] / "android/assets/mandarin-syllables.json"
    primary, pinlu, grades, strokes, gb0, gb1 = load_zip(archive_path)

    by_syllable = {}
    for char, syllable in primary.items():
        by_syllable.setdefault(syllable, []).append(char)

    table = {}
    for syllable, chars in sorted(by_syllable.items()):
        ranked = []
        for char in chars:
            counts = pinlu.get(char, {})
            count = counts.get(syllable, 0)
            dominant = max(counts, key=counts.get) if counts else None
            ambiguous = bool(dominant and dominant != syllable and counts.get(dominant, 0) > count)
            coverage = 0 if char in gb0 else 1 if char in gb1 else 2
            ranked.append((coverage, ambiguous, -count, grades.get(char, 99), strokes.get(char, 99), char))
        ranked.sort()
        chosen = None
        if syllable in OVERRIDES:
            override = OVERRIDES[syllable]
            if primary.get(override) == syllable:
                chosen = override
            else:
                print(f"warning: override {syllable}={override} has reading {primary.get(override)}")
        if not chosen:
            chosen = ranked[0][5]
        table[syllable] = chosen

    destination.write_text(json.dumps(table, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    traditional = [value for value in table.values() if value not in gb0 and value not in gb1]
    print(f"Wrote {len(table)} Mandarin syllables")
    print(f"GB0 characters: {sum(1 for value in table.values() if value in gb0)}, GB1: {sum(1 for value in table.values() if value in gb1)}, outside GB: {len(traditional)}")
    if traditional:
        print("outside GB:", "".join(traditional))


if __name__ == "__main__":
    main()
