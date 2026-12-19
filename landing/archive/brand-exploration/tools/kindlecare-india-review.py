from pathlib import Path
import json
from statistics import median

from PIL import Image, ImageChops, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent
outputs = root / 'outputs'
review_dir = outputs / 'Kindlecare-India-Logos'
review_dir.mkdir(exist_ok=True)
concepts = json.loads((root / 'work/kindlecare-india-inputs.json').read_text(encoding='utf-8'))
fonts = Path('C:/Windows/Fonts')

navy = '#132444'
teal = '#007B71'
ochre = '#D99934'
muted = '#4B596A'
paper = '#F2EDE2'
card_paper = '#FCFAF5'

def font(size, family='regular'):
    names = {'regular': 'segoeui.ttf', 'bold': 'seguisb.ttf', 'serif': 'georgia.ttf'}
    return ImageFont.truetype(str(fonts / names[family]), size)

def cropped_art(path):
    image = Image.open(path).convert('RGB')
    width, height = image.size
    corners = [image.getpixel((x, y)) for x in (3, width - 4) for y in (3, height - 4)]
    background = tuple(int(median(pixel[channel] for pixel in corners)) for channel in range(3))
    distance = ImageChops.difference(image, Image.new('RGB', image.size, background)).convert('L')
    bounds = distance.point(lambda value: 255 if value > 53 else 0).getbbox()
    return (image.crop(bounds) if bounds else image), background

def fit_text(draw, text, size, width, max_lines=3):
    while size > 16:
        face = font(size)
        lines, line = [], ''
        for word in text.split():
            proposed = f'{line} {word}'.strip()
            if line and draw.textlength(proposed, font=face) > width:
                lines.append(line)
                line = word
            else:
                line = proposed
        if line:
            lines.append(line)
        if len(lines) <= max_lines:
            return '\n'.join(lines), face
        size -= 1
    return text, font(size)

for sheet in range(2):
    board = Image.new('RGB', (1600, 1690), paper)
    draw = ImageDraw.Draw(board)
    draw.rectangle((0, 0, 1600, 295), fill=navy)
    draw.rectangle((66, 56, 86, 76), fill=ochre)
    draw.text((105, 52), 'KINDLECARE  /  IDENTITY REVIEW', font=font(23, 'bold'), fill='#AAF1DF')
    draw.text((61, 94), 'Rooted in Indian care', font=font(75, 'serif'), fill=card_paper)
    draw.text((68, 200), 'Ignite the potential within.', font=font(32), fill='#B2EADD')
    draw.text((1405, 61), f'{sheet + 1} / 2', font=font(27, 'bold'), fill='#B2EADD')
    for offset, concept in enumerate(concepts[sheet*5:sheet*5+5]):
        number = sheet*5 + offset + 1
        left = 64 + offset % 2 * 752 if offset < 4 else 440
        top = 328 + offset // 2 * 420
        right = left + 720
        draw.rounded_rectangle((left, top, right, top + 393), radius=20, fill=card_paper, outline='#DCD4C3', width=2)
        draw.text((left + 31, top + 22), f'{number:02d}  /  {concept["focus"].upper()}', font=font(20, 'bold'), fill=teal)
        image, background = cropped_art(concept['path'])
        sample = image.copy()
        sample.thumbnail((606, 157), Image.Resampling.LANCZOS)
        preview = Image.new('RGB', (656, 185), background)
        preview.paste(sample, ((656 - sample.width)//2, (185 - sample.height)//2))
        board.paste(preview, (left + 32, top + 62))
        draw.line((left + 32, top + 259, right - 32, top + 259), fill='#DED6C7', width=2)
        draw.text((left + 31, top + 275), concept['name'], font=font(32, 'bold'), fill=navy)
        text, face = fit_text(draw, concept['meaning'], 22, 650, 2)
        draw.multiline_text((left + 33, top + 330), text, font=face, fill=muted, spacing=4)
        single = Image.new('RGB', (1600, 850), background)
        image.thumbnail((1390, 560), Image.Resampling.LANCZOS)
        single.paste(image, ((1600-image.width)//2, (850-image.height)//2))
        single.save(review_dir / (f'{number:02d}-' + concept['name'].replace(' ', '-') + '.png'), optimize=True)
    draw.text((66, 1617), 'Lighting a small spark that keeps burning.', font=font(22), fill=navy)
    board.save(outputs / f'Kindlecare-India-Review-{sheet+1}.png', optimize=True)
