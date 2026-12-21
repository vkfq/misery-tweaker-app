# Prompts de textura (Nano Banana)

Regras para TODAS: vista ortográfica (de cima, 90°, sem perspectiva), quadrada 2048x2048, luz difusa e uniforme, SEM sombras pintadas, SEM reflexos, SEM fundo (fundo preto liso), sem marca de terceiros. Estilo: hardware escuro, preto e vermelho `#ff2a3d`, marca "MISERY".

## 1. Placa-mãe (`board.png`, proporção 4.4 : 4.8, pode ser 2048x2234)
Top-down orthographic photo of an ATX motherboard PCB bare surface, matte black solder mask, fine copper traces and vias in dark teal and gold, tiny white silkscreen labels (DDR4_A1, PCIE_X16, M2_1, CPU), large "MISERY" wordmark in silver silkscreen at the bottom edge, gold-ringed screw holes at the corners, subtle red accent lines, flat even lighting, no shadows, no components soldered on, no perspective, plain black background, 2048x2234.

## 2. Tampa do processador (`cpu.png`, 1024x1024)
Top-down orthographic of a CPU integrated heat spreader, brushed nickel metal, laser-engraved text "MISERY" and "R5 1600 · 3.2GHz · 6C/12T", small triangle corner marker, thin engraved border, even soft light, no shadows, no perspective, black background.

## 3. Aletas e metal escovado (`brushed.png`, 1024x1024, tileável)
Seamless tileable texture of anisotropic brushed aluminium, horizontal micro scratches, neutral gray, medium contrast, no logo, no color cast, flat lighting.

## 4. Pente de RAM (`ram.png`, proporção 4:1, 2048x512)
Side-on orthographic of a DDR4 RAM heat spreader label, matte black anodized aluminium, bold "MISERY" wordmark in white, small text "DDR4 · 3200MT/s · CL16", thin red `#ff2a3d` stripe along the bottom, subtle brushed texture, flat lighting, no shadows, black background.

## 5. Carenagem da GPU (`gpu.png`, proporção 3:1, 2048x683)
Top-down orthographic of a graphics card shroud plate, matte black plastic with brushed metal inserts, thin red `#ff2a3d` accent line along the center, small "MISERY" logo on the left, angular vents, flat even lighting, no shadows, no fans drawn, black background.

## 6. Ventilador (`fan.png`, 1024x1024)
Top-down orthographic of a 90mm PC case fan with 9 curved blades, matte black frame, subtle red hub ring, "MISERY" tiny on the hub, flat lighting, no motion blur, no shadows, transparent or black background.

## 7. SSD NVMe (`ssd.png`, proporção 2.7:1, 1024x380)
Top-down orthographic of an M.2 2280 NVMe SSD sticker label, dark gray with a red `#ff2a3d` stripe, text "MISERY NVMe" and "1TB · PCIe 3.0 x4", tiny regulatory icons, flat lighting, no shadows, black background.

Depois de gerar: salve em `src/renderer/src/assets/tex/` com esses nomes que eu ligo nas peças.
