# Genera la capa de MODO OSCURO de src/app/globals.css (paleta sobria, sin colores neón).
# Uso: python3 scripts/dark-theme.py   (reemplaza el bloque "Modo oscuro" al final del archivo)
import re
# Fondos y superficies (casi negro con un toque violeta, poco saturado)
BG='#121017'; S1='#1a1721'; S2='#211d29'; S3='#2a2533'; BD='#302a3b'; BD2='#3f374d'
# Textos
T1='#e9e6ef'; T2='#cfcad8'; T3='#aaa3b6'; T4='#8a8397'; T5='#6d667a'
# Acentos lavanda apagados (en vez del morado eléctrico)
ACC='#b3a2d6'; ACC2='#cbbfe3'; ACC3='#9d8bc4'
# Morado para botones y elementos activos: menos saturado
P600='#5f4a96'; P700='#6b55a6'; P500='#56448a'; P950='#16131d'; P900='#221c2e'; P800='#2b2340'
# Estados (tonos apagados)
GRN='#8cc4a5'; GRN_BG='rgba(88,160,120,.16)'; GRN_BG2='rgba(88,160,120,.24)'
AMB='#d4b26a'; AMB_BG='rgba(200,160,70,.14)'; AMB_BG2='rgba(200,160,70,.22)'
RED='#dc8f8f'; RED_BG='rgba(200,90,90,.14)'; RED_BG2='rgba(200,90,90,.22)'
SKY='#93b6cf'; SKY_BG='rgba(110,150,185,.18)'
BLU='#9fb2d6'; BLU_BG='rgba(110,135,190,.20)'
PNK='#d2a0ba'; PNK_BG='rgba(190,110,150,.20)'
ORG='#d6a37f'; ORG_BG='rgba(200,130,80,.20)'

m = {
 'bg-white':('background-color',S1), 'bg-white/90':('background-color','rgba(26,23,33,.92)'),
 'bg-gray-50':('background-color',S2), 'bg-gray-50/60':('background-color',S2), 'bg-gray-100':('background-color',S3), 'bg-gray-200':('background-color',S3),
 'bg-doshi-50':('background-color',S2), 'bg-doshi-50/40':('background-color',BG), 'bg-doshi-50/50':('background-color',S2), 'bg-doshi-100':('background-color',S3), 'bg-doshi-200':('background-color',BD2),
 'bg-doshi-400':('background-color',ACC3), 'bg-doshi-600':('background-color',P600), 'bg-doshi-700':('background-color',P700), 'bg-doshi-800':('background-color',P800),
 'bg-doshi-900':('background-color',P900), 'bg-doshi-950':('background-color',P950),
 'bg-amber-50':('background-color',AMB_BG), 'bg-amber-100':('background-color',AMB_BG2), 'bg-amber-400':('background-color','#4a3c1c'),
 'bg-emerald-50':('background-color',GRN_BG), 'bg-emerald-100':('background-color',GRN_BG2), 'bg-emerald-500':('background-color','#3d7d5d'), 'bg-emerald-600':('background-color','#3a7458'), 'bg-emerald-700':('background-color','#335f4a'),
 'bg-red-50':('background-color',RED_BG), 'bg-red-100':('background-color',RED_BG2), 'bg-red-600':('background-color','#9a4646'), 'bg-red-700':('background-color','#863c3c'),
 'bg-sky-100':('background-color',SKY_BG), 'bg-blue-100':('background-color',BLU_BG), 'bg-pink-100':('background-color',PNK_BG), 'bg-orange-100':('background-color',ORG_BG),
 'bg-pink-500':('background-color','#9b4f73'),
 'text-gray-900':('color',T1), 'text-gray-800':('color',T1), 'text-gray-700':('color',T2), 'text-gray-600':('color',T3), 'text-gray-500':('color',T4), 'text-gray-400':('color',T5),
 'text-slate-600':('color',T3), 'text-slate-400':('color',T5), 'text-black':('color',T1),
 'text-doshi-950':('color',T1), 'text-doshi-900':('color',ACC2), 'text-doshi-800':('color',ACC2), 'text-doshi-700':('color',ACC), 'text-doshi-600':('color',ACC), 'text-doshi-500':('color',ACC3),
 'text-doshi-400':('color','#8f82ab'), 'text-doshi-300':('color','#a497c0'), 'text-doshi-200':('color','#b9aed1'), 'text-doshi-100':('color','#cdc5de'),
 'text-amber-950':('color',AMB), 'text-amber-800':('color',AMB), 'text-amber-700':('color',AMB), 'text-amber-600':('color',AMB),
 'text-emerald-800':('color',GRN), 'text-emerald-700':('color',GRN), 'text-emerald-600':('color',GRN), 'text-emerald-100':('color','#cfe6da'),
 'text-red-700':('color',RED), 'text-red-600':('color',RED), 'text-red-300':('color',RED),
 'text-sky-800':('color',SKY), 'text-sky-700':('color',SKY), 'text-blue-800':('color',BLU), 'text-pink-800':('color',PNK), 'text-orange-800':('color',ORG),
 'border-doshi-100':('border-color',BD), 'border-doshi-200':('border-color',BD2), 'border-doshi-300':('border-color','#54496a'), 'border-doshi-600':('border-color',P600), 'border-doshi-900':('border-color',BD),
 'border-gray-100':('border-color',BD), 'border-gray-300':('border-color',BD2), 'border-slate-300':('border-color',BD2),
 'border-emerald-200':('border-color','rgba(88,160,120,.35)'), 'border-emerald-300':('border-color','rgba(88,160,120,.45)'),
 'border-amber-300':('border-color','rgba(200,160,70,.4)'), 'border-amber-400':('border-color','rgba(200,160,70,.5)'), 'border-red-300':('border-color','rgba(200,90,90,.4)'), 'border-sky-300':('border-color','rgba(110,150,185,.4)'),
 'ring-gray-200':('--tw-ring-color',BD2), 'ring-doshi-100':('--tw-ring-color',BD), 'ring-doshi-200':('--tw-ring-color','rgba(120,100,170,.35)'), 'ring-emerald-200':('--tw-ring-color','rgba(88,160,120,.35)'),
 'border-doshi-500':('border-color','#7d6bb0'), 'border-emerald-500':('border-color','#4f9a76'),
 'shadow-doshi-900/30':('--tw-shadow-color','rgba(0,0,0,.35)'),
 'accent-doshi-600':('accent-color',P700),
}
def esc(c): return re.sub(r'([:/.\[\]])', r'\\\1', c)
lines=[]
for c,(prop,val) in m.items():
    lines.append(f'.dark .{esc(c)}{{{prop}:{val}}}')
    lines.append(f'.dark .{esc("hover:"+c)}:hover{{{prop}:{val}}}')
    lines.append(f'.dark .{esc("focus:"+c)}:focus{{{prop}:{val}}}')
    lines.append(f'.dark .group:hover .{esc("group-hover:"+c)}{{{prop}:{val}}}')
for c,val in (('divide-gray-100',BD),('divide-doshi-100',BD)):
    lines.append(f'.dark .{esc(c)}>:not([hidden])~:not([hidden]){{border-color:{val}}}')

def grad_from(cls,col,rgba0): return f'.dark .{cls} {{ --tw-gradient-from:{col} var(--tw-gradient-from-position); --tw-gradient-to:{rgba0} var(--tw-gradient-to-position); --tw-gradient-stops:var(--tw-gradient-from), var(--tw-gradient-to); }}'
extra=f'''
/* ───────── Modo oscuro ─────────
   Paleta sobria (generada con scripts/dark-theme.py): fondos casi negros, lavanda apagado y estados poco saturados.
   La tienda usa clases de Tailwind de colores claros; aquí se traducen cuando <html> tiene la clase "dark". */
html.dark {{ color-scheme: dark; }}
.dark body {{ background-color:{BG}; color:{T1}; }}
.dark .card {{ background-color:{S1}; border-color:{BD}; box-shadow:none; }}
.dark .btn-primary {{ background-color:{P600}; color:#f3f0f8; box-shadow:none; }}
.dark .btn-primary:hover {{ background-color:{P700}; }}
.dark .btn-secondary {{ background-color:{S2}; border-color:{BD2}; color:{ACC2}; }}
.dark .btn-secondary:hover {{ background-color:{S3}; }}
.dark .btn-ghost {{ color:{ACC2}; }}
.dark .btn-ghost:hover {{ background-color:{S3}; }}
.dark .btn-danger {{ background-color:#9a4646; }}
.dark .input, .dark input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]), .dark textarea, .dark select {{ background-color:{S2}; color:{T1}; border-color:{BD2}; }}
.dark .input:focus, .dark input:focus, .dark textarea:focus, .dark select:focus {{ border-color:#7d6bb0; --tw-ring-color:rgba(120,100,170,.30); }}
.dark ::placeholder {{ color:{T5}; }}
.dark .label {{ color:{T2}; }}
.dark .th {{ color:{T4}; }}
.dark .border, .dark .border-b, .dark .border-t, .dark .border-r, .dark .border-l, .dark .divide-y>:not([hidden])~:not([hidden]) {{ border-color:{BD}; }}
{grad_from('from-doshi-50',S2,'rgba(33,29,41,0)')}
{grad_from('from-doshi-100',S3,'rgba(42,37,51,0)')}
{grad_from('from-doshi-700','#3a2f57','rgba(58,47,87,0)')}
{grad_from('from-emerald-700','#2f5a46','rgba(47,90,70,0)')}
.dark .via-doshi-50 {{ --tw-gradient-to:rgba(33,29,41,0) var(--tw-gradient-to-position); --tw-gradient-stops:var(--tw-gradient-from), {S2} var(--tw-gradient-via-position), var(--tw-gradient-to); }}
.dark .via-doshi-600 {{ --tw-gradient-to:rgba(74,60,120,0) var(--tw-gradient-to-position); --tw-gradient-stops:var(--tw-gradient-from), #4a3c78 var(--tw-gradient-via-position), var(--tw-gradient-to); }}
.dark .to-white {{ --tw-gradient-to:{S1} var(--tw-gradient-to-position); }}
.dark .to-pink-50 {{ --tw-gradient-to:#241a24 var(--tw-gradient-to-position); }}
.dark .to-doshi-500 {{ --tw-gradient-to:#4f3f80 var(--tw-gradient-to-position); }}
.dark .to-emerald-500 {{ --tw-gradient-to:#3d7d5d var(--tw-gradient-to-position); }}
.dark details summary {{ color:{T1}; }}
.dark ::-webkit-scrollbar-thumb {{ background:{BD2}; }}
'''
restore='''
/* La guía de envío siempre se ve en blanco y negro (como sale impresa) */
.dark .guide-label { background:#fff !important; color:#000 !important; border-color:#000 !important; }
.dark .guide-label .bg-white { background:#fff !important; }
.dark .guide-label .bg-black { background:#000 !important; }
.dark .guide-label .text-white { color:#fff !important; }
.dark .guide-label .text-gray-500, .dark .guide-label .text-gray-600, .dark .guide-label .text-gray-700 { color:#333 !important; }
.dark .guide-label .border, .dark .guide-label .border-b, .dark .guide-label .border-t, .dark .guide-label .border-r { border-color:#000 !important; }
'''
css=extra+"\n".join(lines)+"\n"+restore
p='src/app/globals.css'; s=open(p).read()
marker='/* ───────── Modo oscuro'
i=s.find(marker)
if i>=0: s=s[:s.rfind('\n',0,i)]
s=s.rstrip()+"\n"+css
open(p,'w').write(s)
print('ok', len(lines))
