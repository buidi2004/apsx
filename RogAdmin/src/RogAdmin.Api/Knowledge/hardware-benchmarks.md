# Dữ liệu Tham chiếu & Benchmark Phần cứng (Cập nhật thực tế)

## 1. GPU Laptop (Card đồ họa rời NVIDIA GeForce)
| Dòng GPU | Kiến trúc | VRAM & Băng thông | TGP phổ biến | Công nghệ & Hiệu năng thực tế |
|---|---|---|---|---|
| **RTX 5090 Laptop** | Blackwell (GB203) | **24 GB GDDR7** (256-bit) | Tối đa 175W | Hỗ trợ **DLSS 4 Multi-Frame Generation (MFG)**. Nhanh hơn ~10–21% so với RTX 5080 Laptop ở 1440p/4K thuần và vượt ~20% so với RTX 4090 Laptop; 24GB VRAM cực mạnh cho AI/LLM cục bộ, Blender/3D cảnh nặng và game 4K Max Setting. |
| **RTX 5080 Laptop** | Blackwell (GB203) | **16 GB GDDR7** (256-bit) | 125W – 175W | Hỗ trợ **DLSS 4 MFG**. Hiệu năng thuần 1440p/4K ngang ngửa hoặc nhỉnh nhẹ RTX 4090 Laptop thế hệ trước, nhưng có VRAM GDDR7 nhanh hơn và DLSS 4 rất tối ưu P/P ở phân khúc cao cấp. |
| **RTX 5070 Laptop** | Blackwell (GB206) | **8 GB / 12 GB GDDR7** (128-bit) | 80W – 115W+ | Hỗ trợ **DLSS 4 MFG**, mạnh hơn RTX 4070 Laptop, kéo mượt game QHD/2K và dựng phim 4K gọn gàng trên thân máy mỏng nhẹ. |
| **RTX 4090 Laptop** | Ada Lovelace (AD103) | **16 GB GDDR6** (256-bit) | Tối đa 175W | Hỗ trợ DLSS 3 Frame Gen. Sức mạnh thuần vẫn thuộc nhóm đầu bảng, rất hợp 3D/Render và gaming 2K–4K. |
| **RTX 4070 Laptop** | Ada Lovelace (AD106) | **8 GB GDDR6** (128-bit) | 35W – 115W+ | Cân bằng tốt giữa hiệu năng gaming 2K/QHD và nhiệt độ, hợp máy mỏng nhẹ hiệu năng cao. |
| **RTX 4060 Laptop** | Ada Lovelace (AD107) | **8 GB GDDR6** (128-bit) | 35W – 115W+ | Điểm ngọt P/P tầm trung: chơi mượt hầu hết game AAA 1080p–2K với 8GB VRAM và DLSS 3. |
| **RTX 4050 Laptop** | Ada Lovelace (AD107) | **6 GB GDDR6** (96-bit) | 35W – 115W+ | Phù hợp eSports & AAA 1080p thiết lập Medium–High; lưu ý tránh máy giới hạn TGP quá thấp (45W) nếu chơi game nặng. |
| **RTX 3050 Laptop** | Ampere (GA107) | **4 GB hoặc 6 GB GDDR6** | 35W – 80W | Hợp gaming eSports nhẹ (LoL, Valorant, CS2) và đồ họa 2D/CAD cơ bản ở mức giá tiết kiệm. |

**Lưu ý tư vấn GPU:** Cùng một tên RTX nhưng laptop có TGP cao (115W–175W, tản nhiệt lớn) mạnh hơn đáng kể máy mỏng nhẹ bị bóp điện (45W–65W).

## 2. CPU Laptop (Bộ vi xử lý)
| Dòng CPU | Số nhân / luồng | TDP / Đặc điểm | Phù hợp cho nhu cầu nào |
|---|---|---|---|
| **Intel Core Ultra 9 285HX / 275HX** (hoặc bản Plus) | 24 nhân (8P + 16E), 24 luồng | Base 55W, Arrow Lake-HX | Hiệu năng đa nhân đỉnh cao nhất cho render nặng, compile code lớn, gaming cấu hình tối đa. Đổi lại máy thường dày nặng và pin văn phòng chỉ ~4–6 giờ. |
| **AMD Ryzen AI 9 HX 370** | 12 nhân Zen 5/5c, 24 luồng | NPU > 50 TOPS, tiến trình tối ưu điện | Cân bằng tốt nhất giữa hiệu năng đa nhân mạnh, chạy AI trên máy và **pin cực trâu (10–12+ giờ lướt web/làm việc nhẹ)** trên laptop mỏng nhẹ. |
| **Intel Core Ultra 9 185H** | 16 nhân (6P + 8E + 2 LP-E) | 28W – 45W, Meteor Lake | Mỏng nhẹ cao cấp đa dụng, hiệu năng khá và pin cải thiện nhờ nhân tiết kiệm điện LP-E, phù hợp máy 14–16 inch di động. |
| **Intel Core i7-13620H** | 10 nhân (6P + 4E), 16 luồng, 24MB L3 Cache | 45W | Rất khỏe ở phân khúc gaming & kỹ thuật tầm trung nhờ cache L3 lớn 24MB giúp FPS ổn định và đa nhiệm mượt. |
| **Intel Core i5-13420H / Core 5 210H** | 8 nhân (4P + 4E), 12 luồng, 12MB L3 Cache | 35W – 45W | Tối ưu ngân sách cho sinh viên, eSports, lập trình/văn phòng nặng; xung đơn nhân nhanh nhẹn. |
| **AMD Ryzen 7 7435HS** | 8 nhân Zen 3+, 16 luồng | 35W – 54W (**Không có iGPU**) | Hiệu năng đa nhân tốt trong tầm giá rẻ, nhưng vì **không có GPU tích hợp** nên máy luôn chạy card rời, pin khi dùng nhẹ sẽ hao nhanh hơn chip Intel/Ryzen có iGPU. |

## 3. Chip Điện Thoại (SoC Mobile Benchmark tham khảo)
| Vi xử lý | Tiến trình | GPU tích hợp | Geekbench 6 (Đơn / Đa nhân) | AnTuTu v10/v11 | Tư vấn sử dụng |
|---|---|---|---|---|---|
| **Apple A19 Pro** | TSMC 3nm | Apple 6-core GPU | ~3.800–3.850 / ~9.900–10.200 | ~2,35 – 2,55 triệu | Đơn nhân nhanh nhất thế giới, mở app tức thì, quay dựng ProRes & tối ưu iOS mượt dài hạn. |
| **Apple A18 Pro** | TSMC 3nm | Apple 6-core GPU | ~3.300–3.400 / ~8.400–8.800 | ~2,1 – 2,3 triệu | Rất ổn định cho quay chụp, game 3D và thời lượng sử dụng dài nhiều năm. |
| **Snapdragon 8 Elite** | TSMC 3nm (2nd Gen) | Adreno 830 | ~3.000–3.250 / ~10.000–10.600 | ~2,75 – 3,02 triệu | Đỉnh cao hiệu năng Android: nhân Oryon xung tới 4.32GHz cực mạnh cho game nặng Genshin/Wuthering Waves và AI trên máy. |
| **MediaTek Dimensity 9400** | TSMC 3nm | Immortalis-G925 MP12 | ~2.850–2.950 / ~8.900–9.300 | ~2,50 – 2,75 triệu | GPU cực khỏe, giữ FPS game nặng ổn định và kiểm soát nhiệt độ tốt. |
| **MediaTek Dimensity 8450** | TSMC 4nm | Mali-G720 MC7 | ~1.580–1.650 / ~6.200–6.300 | ~1,95 – 2,15 triệu | Chip "cận cao cấp" rất đáng giá tầm 15–20 triệu: chiến mượt game phổ biến ở thiết lập cao và mát máy. |
