import { useApp } from './state'

export type Lang = 'pt-BR' | 'en'

/** Keys are the English text; English needs no table. */
const PT: Record<string, string> = {
  locale: 'pt-BR',
  // cleanup
  Cleanup: 'Limpeza',
  'Extreme Cleanup': 'Limpeza Extrema',
  'Scan C:': 'Analisar C:',
  'Scanning…': 'Analisando…',
  free: 'livres',
  'Scan first, then choose what goes. Windows, Valorant, Vanguard, drivers and dev tools are always protected.': 'Analise primeiro, depois escolha o que sai. Windows, Valorant, Vanguard, drivers e ferramentas de desenvolvimento ficam sempre protegidos.',
  'System junk': 'Lixo do sistema',
  'Select all': 'Selecionar tudo',
  'Large personal files': 'Arquivos pessoais grandes',
  'Items over 20 MB in your personal folders. Nothing here is selected for you, and deleting skips the Recycle Bin.': 'Itens acima de 20 MB nas suas pastas pessoais. Nada aqui vem marcado, e apagar não passa pela Lixeira.',
  'Protected: contains a project, Valorant or tools': 'Protegido: contém projeto, Valorant ou ferramentas',
  'Nothing found.': 'Nada encontrado.',
  'Installed programs': 'Programas instalados',
  'Opens each program\'s own uninstaller. Scan again afterwards.': 'Abre o desinstalador do próprio programa. Analise de novo depois.',
  Uninstall: 'Desinstalar',
  'protected programs hidden': 'programas protegidos ocultos',
  selected: 'selecionados',
  Clean: 'Limpar',
  'Cleaning…': 'Limpando…',
  'Delete permanently?': 'Apagar de vez?',
  'This cannot be undone.': 'Não dá para desfazer.',
  'Personal files': 'Arquivos pessoais',
  Cancel: 'Cancelar',
  'in use, skipped': 'em uso, pulados',
  'Simulation finished: nothing was deleted': 'Simulação concluída: nada foi apagado',
  'Cleanup finished': 'Limpeza concluída',
  'Uninstaller opened': 'Desinstalador aberto',
  'Temporary files': 'Arquivos temporários',
  'User and Windows temp folders. Files in use are skipped.': 'Pastas temporárias do usuário e do Windows. Arquivos em uso são pulados.',
  'Windows Update downloads': 'Downloads do Windows Update',
  'Already downloaded update packages and delivery cache.': 'Pacotes de atualização já baixados e cache de entrega.',
  'Logs and crash dumps': 'Logs e despejos de erro',
  'Error reports, memory dumps and servicing logs.': 'Relatórios de erro, despejos de memória e logs de manutenção.',
  'Browser cache': 'Cache dos navegadores',
  'Cache only: passwords, cookies and history stay.': 'Só o cache: senhas, cookies e histórico ficam.',
  'App cache': 'Cache de aplicativos',
  'Discord, Spotify and other apps. Logins stay.': 'Discord, Spotify e outros. Os logins ficam.',
  'Thumbnail cache': 'Cache de miniaturas',
  'Windows rebuilds it on demand.': 'O Windows recria quando precisar.',
  'Shader cache': 'Cache de shaders',
  'Games may stutter in the first matches while it rebuilds.': 'Os jogos podem travar nas primeiras partidas enquanto ele é recriado.',
  'Recycle Bin': 'Lixeira',
  'Permanently empties the bin on C:.': 'Esvazia de vez a lixeira do C:.',
  'Hibernation file': 'Arquivo de hibernação',
  'Turns off hibernation and Fast Startup.': 'Desliga a hibernação e a Inicialização Rápida.',
  'Old Windows components': 'Componentes antigos do Windows',
  'Installed updates can no longer be uninstalled. Takes several minutes.': 'As atualizações instaladas não poderão mais ser removidas. Leva vários minutos.',
  // nav / chrome
  Home: 'Início', Aggressive: 'Agressivo', User: 'Usuário', Tweaks: 'Otimizações', Crosshair: 'Mira', Display: 'Tela', Settings: 'Configurações',
  Minimize: 'Minimizar', Maximize: 'Maximizar', Close: 'Fechar', 'Join our Discord': 'Entre no nosso Discord', 'Join Discord': 'Entrar no Discord',
  // home
  'Input, crosshair, and display calibration in one place.': 'Entrada, mira e calibração de tela em um só lugar.',
  'External Crosshair': 'Mira Externa', 'Active Tweaks': 'Otimizações Ativas', Uptime: 'Tempo Ativo', Off: 'Desligada', Active: 'Ativa',
  Shortcuts: 'Atalhos',
  'Discord account, session & history': 'Conta do Discord, sessão e histórico',
  'Mouse, keyboard & performance': 'Mouse, teclado e desempenho',
  'External click-through overlay': 'Mira sobreposta sem interferir nos cliques',
  'Live color calibration': 'Calibração de cores ao vivo',
  'Background & preferences': 'Fundo e preferências',
  // tweaks
  Essential: 'Essencial', Complete: 'Completo', Restore: 'Restaurar', MOUSE: 'MOUSE', KEYBOARD: 'TECLADO', PERFORMANCE: 'DESEMPENHO',
  MODULES: 'MÓDULOS', ACTIVE: 'ATIVOS', Admin: 'Admin',
  'Every change is backed up first. Restore puts Windows back exactly as it was.': 'Toda alteração é salva antes. Restaurar deixa o Windows exatamente como estava.',
  'Already applied': 'Já aplicado', 'tweaks applied': 'otimizações aplicadas', 'Tweaks restored': 'Otimizações restauradas',
  'Nothing to restore': 'Nada para restaurar', failed: 'falharam', on: 'ligada', off: 'desligada', enabled: 'ativada', restored: 'restaurada',
  'Sign out to apply': 'Saia da conta para aplicar', 'Requires reboot': 'Requer reinício', 'While MISERY runs': 'Enquanto o MISERY roda',
  'Administrator permission was declined': 'Permissão de administrador negada',
  // crosshair
  'A click-through overlay that sits above your game. It never touches game memory or files.':
    'Uma sobreposição que fica acima do jogo e deixa o clique passar. Nunca toca na memória ou nos arquivos do jogo.',
  Activate: 'Ativar', Deactivate: 'Desativar', Preview: 'Prévia', Library: 'Biblioteca', Saved: 'Salvas', Builder: 'Criar Mira', Custom: 'Personalizada',
  'Upload PNG': 'Enviar PNG', Save: 'Salvar', Geometry: 'Geometria', Width: 'Largura', Height: 'Altura', Opacity: 'Opacidade',
  'Position X': 'Posição X', 'Position Y': 'Posição Y', 'Aspect ratio': 'Proporção', Locked: 'Travada', Unlocked: 'Destravada',
  'Show Crosshair': 'Mostrar Mira', Inactive: 'Inativa', 'Global Hotkey': 'Atalho Global', 'Toggles the overlay in-game': 'Liga e desliga a mira dentro do jogo',
  'Press keys… (Esc)': 'Pressione as teclas… (Esc)',
  'To appear in clips, play in Borderless Windowed mode and use Display Capture.':
    'Para aparecer nos clipes, jogue em modo Janela sem Bordas e use Captura de Tela.',
  'Small image scaled up a lot. Edges will look blocky. Use a larger source image.':
    'Imagem pequena muito ampliada. As bordas vão ficar serrilhadas. Use uma imagem maior.',
  'Upload a PNG, SVG or WebP with a transparent background, or save the current one.':
    'Envie um PNG, SVG ou WebP com fundo transparente, ou salve a mira atual.',
  'Use a PNG, SVG or WebP file': 'Use um arquivo PNG, SVG ou WebP', 'Image is larger than 2 MB': 'A imagem é maior que 2 MB',
  'Already saved': 'Já salva', 'Geometry restored': 'Geometria restaurada', 'is taken by another app': 'já está em uso por outro app',
  'Hotkey set to': 'Atalho definido para', 'Preset loaded': 'Predefinição carregada', Color: 'Cor', Thickness: 'Espessura', Length: 'Comprimento',
  Gap: 'Espaço central', Outline: 'Contorno', 'Outline thickness': 'Espessura do contorno', 'Center dot': 'Ponto central', 'Dot size': 'Tamanho do ponto',
  'T-style (no top arm)': 'Estilo T (sem braço superior)', Delete: 'Excluir',
  // display
  'Display Calibration': 'Calibração de Tela', 'Calibration active': 'Calibração ativa', 'Recalibration stopped': 'Calibração parada',
  'Restore Monitor': 'Restaurar Monitor', 'Changes apply live to every monitor. MISERY puts your original colors back when it closes.':
    'As mudanças valem na hora para todos os monitores. O MISERY devolve suas cores originais ao fechar.',
  Presets: 'Predefinições', Calibration: 'Calibração', Saturation: 'Saturação', Temperature: 'Temperatura', Gamma: 'Gama', Contrast: 'Contraste',
  'Brightness (DDC/CI)': 'Brilho (DDC/CI)', 'Brightness · Unavailable': 'Brilho · Indisponível',
  'This monitor does not allow software brightness control.': 'Este monitor não permite controle de brilho por software.',
  'Personal Saves': 'Salvos Pessoais', 'Save Look': 'Salvar Visual',
  'Tune the sliders, then save the result here to switch back to it in one click.': 'Ajuste os controles e salve aqui para voltar a ele com um clique.',
  Neutral: 'Neutro', Saturated: 'Saturado', Warm: 'Quente', Night: 'Noturno', 'High Contrast': 'Alto Contraste',
  'Default Windows colors': 'Cores padrão do Windows', 'Boosts color vibrancy so targets pop': 'Cores mais vivas para destacar os alvos',
  'Warmer palette, less harsh blue': 'Paleta mais quente, menos azul', 'Lifts dark shadows, cooler tone': 'Clareia sombras escuras, tom mais frio',
  'Maximum silhouette and detail readability': 'Máxima leitura de silhuetas e detalhes', 'Monitor restored': 'Monitor restaurado',
  'Look applied': 'Visual aplicado', 'Windows limited the gamma range. Try a gentler value.': 'O Windows limitou a faixa de gama. Tente um valor mais suave.',
  'Saturation effect unavailable': 'Efeito de saturação indisponível',
  // settings
  'Appearance & Background': 'Aparência e Fundo', Reset: 'Redefinir', 'Custom file': 'Arquivo próprio', 'No background': 'Sem fundo',
  'Background Controls': 'Controles do Fundo', Blur: 'Desfoque', 'Brightness / Clarity': 'Brilho / Nitidez',
  'Tactical Grid Overlay': 'Grade Tática', 'Faint HUD grid lines behind the interface': 'Linhas de grade suaves atrás da interface',
  'Grid Opacity': 'Opacidade da Grade', 'General & Performance': 'Geral e Desempenho', Language: 'Idioma',
  'Interface language': 'Idioma da interface',
  'Launch on Windows startup': 'Iniciar com o Windows', 'Start MISERY when you sign in to Windows': 'Abre o MISERY quando você entra no Windows',
  'Minimize to system tray': 'Minimizar para a bandeja', 'Closing the window keeps MISERY running in the tray': 'Fechar a janela mantém o MISERY rodando na bandeja',
  'Discord Rich Presence': 'Discord Rich Presence', 'Shows "Using MISERY" on your Discord profile': 'Mostra "Usando MISERY" no seu perfil do Discord',
  'Performance Mode': 'Modo Desempenho', 'Pauses background video and effects while MISERY is minimized or a game has focus':
    'Pausa vídeo de fundo e efeitos quando o MISERY está minimizado ou um jogo está em foco',
  'Reduce Motion': 'Reduzir Animações', 'Turns off animations throughout the app': 'Desliga as animações em todo o app',
  'Background updated': 'Fundo atualizado', 'Background reset': 'Fundo redefinido', 'Unsupported file type': 'Tipo de arquivo não suportado',
  'File is larger than 200 MB': 'O arquivo é maior que 200 MB',
  // user
  'Discord Account': 'Conta do Discord', Refresh: 'Atualizar', Logout: 'Sair', Online: 'Online', Offline: 'Offline',
  'Member Since': 'Membro Desde', 'Account Created': 'Conta Criada', Role: 'Cargo', Server: 'Servidor', members: 'membros', online: 'online',
  'Connect Discord to show your profile and server details here.': 'Conecte o Discord para mostrar seu perfil e os dados do servidor aqui.',
  'Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET to .env, then rebuild.': 'Adicione DISCORD_CLIENT_ID e DISCORD_CLIENT_SECRET no .env e recompile.',
  'Connect Discord': 'Conectar Discord', 'Waiting for browser…': 'Aguardando o navegador…', Session: 'Sessão', 'Time Running': 'Tempo Rodando',
  History: 'Histórico', Clear: 'Limpar', 'Nothing logged yet.': 'Nada registrado ainda.', ALL: 'TUDO', TWEAKS: 'OTIMIZAÇÕES', CROSSHAIR: 'MIRA',
  DISPLAY: 'TELA', SYSTEM: 'SISTEMA', Member: 'Membro', 'Discord app running': 'App do Discord aberto', 'Discord app not detected': 'App do Discord não detectado',
  // v1.1: motion / palette / codes / profiles / readouts
  Deleted: 'Excluído', Undo: 'Desfazer', 'History cleared': 'Histórico limpo', 'No changes': 'Sem alterações',
  'Live Status': 'Status ao vivo', 'Timer Resolution': 'Resolução do timer', 'Power Plan': 'Plano de energia',
  'Polling Rate Test': 'Teste de polling rate', 'Move your mouse quickly in circles here': 'Mova o mouse rápido em círculos aqui', Current: 'Atual', Peak: 'Pico',
  Copied: 'Copiado', 'Copy Code': 'Copiar código', 'Import Code': 'Importar código', Apply: 'Aplicar', 'Invalid code': 'Código inválido',
  'Code imported': 'Código importado', Imported: 'Importado', 'Crosshair code copied': 'Código da mira copiado', 'Look code copied': 'Código do look copiado',
  'Image too large for a code: copied geometry and builder': 'Imagem grande demais para código: copiei geometria e criador',
  'Game Profiles': 'Perfis de jogo', 'Auto-switch': 'Troca automática', 'New Profile': 'Novo perfil', optional: 'opcional', 'No profiles yet.': 'Nenhum perfil ainda.',
  'Manual only': 'Somente manual', Profile: 'Perfil', 'Profile saved': 'Perfil salvo', 'Profile applied': 'Perfil aplicado', 'Profile ended, setup restored': 'Jogo fechado, configuração restaurada',
  'Saves the current crosshair and display look. With Auto-switch on, it applies when the game starts and restores your setup when it closes.': 'Salva a mira e o look de tela atuais. Com a troca automática ligada, aplica quando o jogo abre e restaura sua configuração quando ele fecha.',
  Pages: 'Páginas', 'Search pages, tweaks, crosshairs, looks…': 'Buscar páginas, otimizações, miras, looks…', 'No results': 'Nenhum resultado',
  // wallpapers / slider reset
  Wallpapers: 'Papéis de parede', 'Windows desktop wallpapers': 'Papéis de parede da área de trabalho', Failed: 'Falhou',
  'Desktop wallpaper applied': 'Papel de parede aplicado', 'Original desktop wallpaper restored': 'Papel de parede original restaurado',
  'Pick a wallpaper, then Apply to set it as your Windows desktop (Stretch). Restore brings back your original wallpaper and fit mode.': 'Escolha um papel de parede e clique em Aplicar para colocá-lo na área de trabalho do Windows (Ampliar). Restaurar traz de volta seu papel de parede e ajuste originais.',
  'No wallpapers found in assets/wallpapers.': 'Nenhum papel de parede encontrado em assets/wallpapers.', 'Unsupported file': 'Arquivo não suportado',
  'Interface Sounds': 'Sons da Interface', 'Subtle clicks and charge sounds (Aggressive Mode)': 'Cliques sutis e som de carga (Modo Agressivo)',
  'Windows refused the wallpaper': 'O Windows recusou o papel de parede', 'Reset to default': 'Redefinir para o padrão'
}

export const TWEAK_PT: Record<string, { title: string; desc: string }> = {
  'mouse-accel': { title: 'Desativar Aceleração do Mouse', desc: 'Desliga "Aumentar precisão do ponteiro" (MouseSpeed, MouseThreshold1/2 = 0) para mira 1:1 real.' },
  markc: { title: 'Curva 1:1 (MarkC)', desc: 'Grava uma curva linear SmoothMouseXCurve / SmoothMouseYCurve para o Windows não aplicar escala.' },
  'hid-mouse': { title: 'Desativar Economia de Energia do Mouse', desc: 'Impede o Windows de suspender o mouse para economizar energia, mantendo o sensor 100% responsivo.' },
  'filter-keys': { title: 'Desativar Teclas de Filtragem', desc: 'Impede o Windows de ignorar ou atrasar toques repetidos rápidos.' },
  'sticky-keys': { title: 'Desativar Teclas de Aderência', desc: 'Remove o aviso e o atalho de 5× Shift.' },
  'toggle-keys': { title: 'Desativar Teclas de Alternância', desc: 'Remove o bipe e o aviso no Caps / Num / Scroll Lock.' },
  'key-repeat': { title: 'Repetição de Tecla Máxima', desc: 'Menor atraso e maior velocidade de repetição (KeyboardDelay = 0, KeyboardSpeed = 31).' },
  'hid-kbd': { title: 'Desativar Economia de Energia do Teclado', desc: 'Impede a suspensão automática USB / HID dos teclados.' },
  'priority-sep': { title: 'Priorizar Programas em Primeiro Plano', desc: 'Define Win32PrioritySeparation como 0x26 para a janela do jogo receber prioridade.' },
  'power-plan': { title: 'Plano de Energia Alto Desempenho', desc: 'Ativa Alto Desempenho (ou cria Desempenho Máximo) via powercfg. Restaura seu plano anterior.' },
  'usb-suspend': { title: 'Desativar Suspensão Seletiva USB', desc: 'Impede o Windows de desligar portas USB no plano de energia ativo (tomada e bateria).' },
  hags: { title: 'Agendamento de GPU Acelerado por Hardware', desc: 'Ativa o HAGS (HwSchMode = 2) para a GPU gerenciar seu próprio agendamento de memória.' },
  telemetry: { title: 'Desativar Tarefas de Telemetria', desc: 'Desativa CEIP, Compatibility Appraiser e tarefas de diagnóstico. Cada tarefa volta ao restaurar.' },
  timer: { title: 'Resolução de Timer 0,5 ms', desc: 'Pede um timer de sistema de 0,5 ms via NtSetTimerResolution, reafirmado a cada 5 s. Liberado ao desligar ou fechar o MISERY.' },
  'net-throttle': { title: 'Limitação de Rede / Modo de Jogo', desc: 'Desativa NetworkThrottlingIndex, define SystemResponsiveness em 10, desliga o Game DVR e ativa o Modo de Jogo.' }
}

export function translate(lang: Lang, key: string): string {
  if (key === 'locale') return lang
  return lang === 'pt-BR' ? (PT[key] ?? key) : key
}

/** React hook: t('English text') → text in the current language. */
export function useT(): (key: string) => string {
  const lang = useApp((s) => s.lang)
  return (key) => translate(lang, key)
}

/** For non-React code (toasts/logs fired from callbacks). */
export const t = (key: string): string => translate(useApp.getState().lang, key)
