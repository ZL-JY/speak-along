#!/usr/bin/env python3
"""Expand the example sentence library and rewrite lessons.js."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / 'android' / 'assets' / 'lessons.js'

NEW = [
    # shopping
    ('shopping', ['Do you have this', 'in a larger size?'], '这件有大一号的吗？'),
    ('shopping', ['Where is', 'the fitting room?'], '试衣间在哪里？'),
    ('shopping', ['Can I try', 'this on?'], '我可以试穿吗？'),
    ('shopping', ['Is this', 'on sale?'], '这个在打折吗？'),
    ('shopping', ['Can I return it', "if it doesn't fit?"], '不合适可以退吗？'),
    ('shopping', ["I'm just looking,", 'thanks.'], '我只是看看，谢谢。'),
    # dining
    ('dining', ['A table for two,', 'please.'], '两位，谢谢。'),
    ('dining', ['Could I see', 'the menu?'], '可以看一下菜单吗？'),
    ('dining', ['What do you', 'recommend?'], '你推荐什么？'),
    ('dining', ['Could we get', 'the bill, please?'], '可以买单吗？'),
    ('dining', ['I have', 'a food allergy.'], '我有食物过敏。'),
    ('dining', ['Could I get this', 'without onions?'], '这个不要洋葱可以吗？'),
    # health
    ('health', ["I'd like to make", 'an appointment.'], '我想预约。'),
    ('health', ["I've had a headache", 'since yesterday.'], '我从昨天开始头痛。'),
    ('health', ['Do I need', 'a prescription?'], '需要处方吗？'),
    ('health', ['Where is', 'the nearest pharmacy?'], '最近的药店在哪里？'),
    ('health', ["I'm allergic", 'to penicillin.'], '我对青霉素过敏。'),
    ('health', ['How often', 'should I take this?'], '这个多久吃一次？'),
    # housing
    ('housing', ["I'm here", 'to see the apartment.'], '我来看房。'),
    ('housing', ['Is the rent', 'inclusive of utilities?'], '房租包含水电吗？'),
    ('housing', ['When could I', 'move in?'], '我什么时候能入住？'),
    ('housing', ['The sink', 'is leaking.'], '水槽在漏水。'),
    ('housing', ['Could you', 'turn the music down?'], '能把音乐调小一点吗？'),
    ('housing', ['My package', 'is at the front desk.'], '我的包裹在前台。'),
    # bank
    ('bank', ["I'd like to", 'open an account.'], '我想开个账户。'),
    ('bank', ['My card', 'was declined.'], '我的卡被拒了。'),
    ('bank', ['Could you check', 'my balance?'], '可以查一下余额吗？'),
    ('bank', ['I need to', 'transfer some money.'], '我需要转一些钱。'),
    ('bank', ['The ATM', 'kept my card.'], '取款机吞了我的卡。'),
    ('bank', ['Is there a fee', 'for this transfer?'], '这笔转账有手续费吗？'),
    # phone
    ('phone', ['Could you', 'speak up a little?'], '你能大声一点吗？'),
    ('phone', ["I'm calling", 'about my order.'], '我打电话来问订单。'),
    ('phone', ['Could I', 'leave a message?'], '我可以留言吗？'),
    ('phone', ['I think we have', 'a bad connection.'], '我觉得信号不好。'),
    ('phone', ['Could you repeat', 'the last part?'], '你能重复最后一部分吗？'),
    ('phone', ["I'll call you back", 'in five minutes.'], '我五分钟后回你电话。'),
    # social
    ('social', ['Do you want to', 'grab a coffee?'], '要一起喝杯咖啡吗？'),
    ('social', ['What are you up to', 'this weekend?'], '这周末你打算做什么？'),
    ('social', ["I'd love to,", "but I'm busy."], '我很想去，但我很忙。'),
    ('social', ["Let's meet", 'at seven.'], '我们七点见吧。'),
    ('social', ['It was great', 'seeing you.'], '很高兴见到你。'),
    ('social', ['Text me', 'when you get home.'], '到家给我发消息。'),
    # school
    ('school', ['Could you explain', 'that again?'], '你能再解释一遍吗？'),
    ('school', ['When is', 'the assignment due?'], '作业什么时候交？'),
    ('school', ['I missed', 'the last class.'], '我错过了上一节课。'),
    ('school', ['Can I borrow', 'your notes?'], '我可以借你的笔记吗？'),
    ('school', ['How do I sign up', 'for the course?'], '这门课怎么报名？'),
    ('school', ["I'd like to", 'ask a question.'], '我想问个问题。'),
]

source = PATH.read_text(encoding='utf-8')
match = re.search(r'(?s)^window\.speakLessons\s*=\s*(\[.*\]);\s*$', source)
if not match:
    raise SystemExit('Expected window.speakLessons = [...];')
lessons = json.loads(match.group(1))
if len(lessons) >= 24 + len(NEW):
    print(f'lessons already expanded ({len(lessons)}); nothing to do')
    raise SystemExit(0)
next_id = 25
for category, parts, translation in NEW:
    lessons.append({
        'id': f's{next_id:02d}',
        'category': category,
        'parts': parts,
        'translation': translation,
    })
    next_id += 1
ids = [lesson['id'] for lesson in lessons]
if len(ids) != len(set(ids)):
    raise SystemExit('Duplicate lesson ids')
lines = ['window.speakLessons = [']
for index, lesson in enumerate(lessons):
    comma = ',' if index < len(lessons) - 1 else ''
    lines.append('  ' + json.dumps(lesson, ensure_ascii=False, separators=(',', ':')) + comma)
lines.append('];')
PATH.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(f'lessons={len(lessons)} categories={sorted(set(lesson["category"] for lesson in lessons))}')
