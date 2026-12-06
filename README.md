# ATG TCG — Bản chơi thử

Game thẻ bài đối kháng lấy nhịp chiến đấu kiểu Legends of Runeterra và hệ Hero của Liên Quân Mobile. Bản này là prototype web chơi với máy, dựng theo tài liệu thiết kế gameplay v0.1.

## Chạy

Mở `game/index.html` qua một web server tĩnh, ví dụ:

```
python -m http.server 8767 --directory game
```

rồi vào http://localhost:8767.

## Cấu trúc

| File | Vai trò |
|---|---|
| `game/core.js` | Lõi luật: state, validate hành động, hiệu ứng, combat, Mục tiêu lớn. Không phụ thuộc UI, RNG tất định theo seed. Dữ liệu Hero/lá bài khai báo dạng data. |
| `game/ai.js` | Máy đối thủ theo thứ tự ưu tiên. |
| `game/ui.js` | Giao diện bàn đấu, vẽ lại từ state sau mỗi hành động. |
| `game/style.css` | Phong cách khung Hoàng Kim. |

## Luật đã có

HP 35 · Mana 4→9 + Mana tạm thời (tối đa 5) · Roster 8 Hero + 1 Commander · Ready → Signature Skill · Respawn +2 · Lane Bonus · Commander Deck (2 lần/Round, Ultimate đếm ngược 14→7) · nhịp hành động luân phiên + Attack Token · tối đa 6 attacker, chặn, cửa sổ Fast, Xuyên phá · Săn Mục Tiêu độc lập (Round 1/4/8) · Infinity có Tiến trình · Phù du · Trang bị (tối đa 2, 1 Huyền thoại) · Lính triệu hồi, King Kong hợp thể.

## Giả định tạm cho các điểm "chưa khóa"

- Ngưỡng Mục tiêu Round 4 = 14, Round 8 = 20; hòa tiến độ thì cả hai cùng nhận thưởng; mục tiêu đợt cũ biến mất khi đợt mới đến.
- Mana thường dư cuối Round → Mana tạm thời; Mana tạm thời không dùng để triển khai Hero.
- Mana bỏ phí = Mana thường dư cuối Round.
- Ultimate dùng xong reset về 14. Tối đa 4 Lính. Infinity mới thay Infinity cũ.
- Cuối Round mọi đơn vị hồi đầy máu. Không có 2 bản cùng Hero trên sân.
