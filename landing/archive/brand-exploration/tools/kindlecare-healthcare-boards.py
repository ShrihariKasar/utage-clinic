import json
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent
concepts = json.loads((root / 'work/kindlecare-healthcare-inputs.json').read_text(encoding='utf-8'))
outputs = root / 'outputs'
assets = outputs / 'Kindlecare-Healthcare-Logos'
assets.mkdir(exist_ok=True)
font_dir = Path('C:/Windows/Fonts')
navy, teal, muted = '#132444', '#007c72', '#465a72'

def font(size, strong=False):
    return ImageFont.truetype(str(font_dir / ('seguisb.ttf' if strong else 'segoeui.ttf')), size)

def artwork(source, width, height):
    image = Image.open(source).convert('RGB')
    diff = ImageChops.difference(image, Image.new('RGB', image.size, 'white')).convert('L')
    bounds = diff.point(lambda value: 255 if value > 40 else 0).getbbox()
    image = image.crop(bounds) if bounds else image
    image.thumbnail((width, height), Image.Resampling.LANCZOS)
    return image

for page in (0, 1):
    board = Image.new('RGB', (1520, 1410), '#eaf5f6')
    draw = ImageDraw.Draw(board)
    draw.rectangle((0, 0, 1520, 218), fill=navy)
    draw.text((60, 41), 'KINDLECARE  /  BRAND REVIEW', font=font(20, True), fill='#a7f0df')
    draw.text((58, 74), 'Healthcare logo concepts', font=font(62, True), fill='white')
    draw.text((62, 157), 'Ignite the potential within.', font=font(29), fill='#b5eee2')
    draw.text((1332, 52), f'{page + 1} / 2', font=font(24, True), fill='#a7f0df')
    for offset, item in enumerate(concepts[page * 5:page * 5 + 5]):
        number = page * 5 + offset + 1
        x = 55 + offset % 2 * 720 if offset < 4 else 415
        y = 249 + offset // 2 * 365
        draw.rounded_rectangle((x, y, x + 690, y + 338), radius=24, fill='white', outline='#c6e0e3', width=2)
        draw.text((x+28, y+18), f'{number:02d}', font=font(22, True), fill=teal)
        logo = artwork(item['path'], 596, 137)
        board.paste(logo, (x+(690-logo.width)//2, y+121-logo.height//2))
        draw.line((x+28, y+202, x+662, y+202), fill='#d9e9ea', width=2)
        draw.text((x+28, y+220), item['name'], font=font(32, True), fill=navy)
        draw.text((x+30, y+275), item['meaning'], font=font(21), fill=muted)
        isolated = artwork(item['path'], 1280, 470)
        output = Image.new('RGB', (1500, 720), 'white')
        output.paste(isolated, ((1500-isolated.width)//2, (720-isolated.height)//2))
        output.save(assets / (f"{number:02d}-" + item['name'].replace(' ', '-') + '.png'), optimize=True)
    draw.text((56, 1368), 'Lighting a small spark that keeps burning.', font=font(18), fill=muted)
    board.save(outputs / f'Kindlecare-Healthcare-Review-{page+1}.png', optimize=True)
