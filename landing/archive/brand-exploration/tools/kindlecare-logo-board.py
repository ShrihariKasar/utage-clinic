from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont, ImageChops

workspace = Path(__file__).resolve().parent.parent
outputs = workspace / 'outputs'
concepts = json.loads((workspace / 'work' / 'kindlecare-logo-inputs.json').read_text(encoding='utf-8'))
fonts = Path('C:/Windows/Fonts')
navy = '#132444'
teal = '#007c72'
muted = '#465a72'

def font(size, weight='regular'):
    return ImageFont.truetype(str(fonts / ('seguisb.ttf' if weight == 'semibold' else 'segoeui.ttf')), size)

def crop_art(im):
    distance = ImageChops.difference(im, Image.new('RGB', im.size, 'white')).convert('L')
    bounds = distance.point(lambda p: 255 if p > 37 else 0).getbbox()
    return im.crop(bounds) if bounds else im

canvas = Image.new('RGB', (1560, 1570), '#eaf5f6')
d = ImageDraw.Draw(canvas)
d.rectangle((0, 0, 1560, 242), fill=navy)
d.rounded_rectangle((60, 53, 98, 59), radius=3, fill='#6fe4ca')
d.text((113, 44), 'KINDLECARE  /  BRAND REVIEW', font=font(21, 'semibold'), fill='#abf1e4')
d.text((58, 83), 'Five logo concepts', font=font(66, 'semibold'), fill='white')
d.text((64, 172), 'Ignite the potential within.', font=font(30), fill='#c1eee7')

directory = outputs / 'Kindlecare-Logo-Concepts'
directory.mkdir(exist_ok=True)
for i, item in enumerate(concepts):
    left = 60 + i % 2 * 735
    top = 277 + i // 2 * 407
    if i == 4:
        left = 427
    right = left + 705
    d.rounded_rectangle((left, top, right, top + 376), radius=26, fill='white', outline='#c9e2e4', width=2)
    d.text((left + 32, top + 21), f"{i+1:02d}", font=font(21, 'semibold'), fill=teal)
    art = Image.open(item['path']).convert('RGB')
    cropped = crop_art(art)
    cropped.thumbnail((610, 157), Image.Resampling.LANCZOS)
    canvas.paste(cropped, (left + (705 - cropped.width)//2, top + 137 - cropped.height//2))
    d.line((left+32, top+231, right-32, top+231), fill='#dbeaec', width=2)
    d.text((left+32, top+249), item['label'], font=font(33, 'semibold'), fill=navy)
    d.multiline_text((left+33, top+303), item['meaning'], font=font(22), fill=muted, spacing=4)
    output = directory / (f"{i+1:02d}-" + item['label'].replace(' ', '-') + '.png')
    single = Image.new('RGB', (1500, 780), 'white')
    single_art = crop_art(art)
    single_art.thumbnail((1280, 500), Image.Resampling.LANCZOS)
    single.paste(single_art, ((1500-single_art.width)//2, (780-single_art.height)//2))
    single.save(output, optimize=True)

d.text((62, 1524), 'Lighting a small spark that keeps burning.', font=font(18), fill=muted)
canvas.save(outputs / 'Kindlecare-Logo-Review.png', optimize=True)
canvas.save(workspace / 'work' / 'kindlecare-logo-review-preview.png')
