"""Tạo biểu tượng ứng dụng (cờ Phần Lan cách điệu trên nền xanh). Chạy: python3 tools/make_icons.py
Cần Pillow. Kết quả nằm trong thư mục icons/ và đã được đóng gói sẵn trong dự án."""
import os
from PIL import Image, ImageDraw

BLUE = (0, 53, 128, 255)
WHITE = (255, 255, 255, 255)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")
SS = 4  # siêu lấy mẫu để viền mịn

def draw_icon(size, rounded, flag_width):
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.2), fill=BLUE)
    else:
        d.rectangle([0, 0, s, s], fill=BLUE)
    fw = int(s * flag_width)
    fh = int(fw * 11 / 18)
    x0, y0 = (s - fw) // 2, (s - fh) // 2
    d.rounded_rectangle([x0, y0, x0 + fw, y0 + fh], radius=int(fw * 0.04), fill=WHITE)
    t = int(fh * 0.2)                      # độ dày chữ thập
    cx = x0 + int(fw * 8 / 18)             # chữ thập lệch trái như cờ thật
    cy = y0 + fh // 2
    d.rectangle([x0, cy - t // 2, x0 + fw, cy + t // 2], fill=BLUE)
    d.rectangle([cx - t // 2, y0, cx + t // 2, y0 + fh], fill=BLUE)
    return img.resize((size, size), Image.LANCZOS)

def save(img, name):
    img.save(os.path.join(OUT, name), optimize=True)
    print("đã tạo", name, img.size)

os.makedirs(OUT, exist_ok=True)
save(draw_icon(192, True, 0.66), "icon-192.png")
save(draw_icon(512, True, 0.66), "icon-512.png")
save(draw_icon(512, False, 0.58), "icon-maskable-512.png")   # nội dung nằm trong vùng an toàn 80%
save(draw_icon(180, False, 0.66), "apple-touch-icon.png")      # iOS tự bo góc
