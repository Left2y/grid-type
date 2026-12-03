import { CellShape } from './types/gridType';

export type UiLocale = 'zh' | 'en';

export interface UiStrings {
  topbar: {
    saved: string;
    saving: string;
    docs: string;
    parts: string;
    accentYellow: string;
    accentRed: string;
    accentGroupLabel: string;
    surfaceGroupLabel: string;
    localeGroupLabel: string;
    light: string;
    dark: string;
    zhLabel: string;
    enLabel: string;
  };
  left: {
    badgeMeta: string;
    overview: string;
    selectFont: string;
    fontNameLabel: string;
    fontNameHint: string;
    newFont: string;
    duplicateFont: string;
    wordmarks: string;
    wordmarksTip: string;
    newWordmark: string;
    letters: string;
    newLetter: string;
    lettersHint: string;
    letterTileTitle: (char: string, cp: string) => string;
    colophonDevice: string;
    colophonGrid: string;
    colophonReg: string;
    slantShort: (deg: number) => string;
    roundShort: (pct: number) => string;
  };
  overview: {
    summary: (name: string, wmCount: number, letterCount: number) => string;
    backToEditor: string;
    wordmarks: string;
    newWordmarkBtn: string;
    letters: string;
    newLetterBtn: string;
    colsCount: (cols: number) => string;
  };
  editor: {
    title: string;
    wordmarkTag: string;
    letterTag: string;
    cols: string;
    rows: string;
    cell: string;
    counter: string;
    linkedIn: (n: number) => string;
    focus: string;
    viewClean: string;
    kern: string;
    cutKerningTitle: (idx: number) => string;
    done: string;
    unlinkTitle: string;
    zoomOut: string;
    zoomReset: string;
    zoomIn: string;
    footerLeft: string;
    hintConnect: string;
    hintSelect: string;
    hintDefault: string;
  };
  cellInspector: {
    selectedCount: (n: number) => string;
    modeAriaLabel: string;
    modes: {
      all: string;
      corner: string;
      trim: string;
      arc: string;
    };
    shapes: Record<CellShape, string>;
    clear: string;
    connect: string;
    separate: string;
    chamfer: string;
    chamferTitle: string;
    noCurve: string;
    noCurveTitle: string;
  };
  tools: {
    select: string;
    fill: string;
    connect: string;
    split: string;
    arc: string;
    tilt: string;
    undo: string;
    redo: string;
    undoTitle: string;
    redoTitle: string;
  };
  preview: {
    placeholder: string;
    ariaInput: string;
    keepAsTestWord: string;
    swatchAriaLabel: string;
    swatches: Record<0 | 1 | 2 | 3, string>;
    tracking: string;
    hidePreview: string;
    showPreview: string;
    missing: (n: number) => string;
    removeWordAria: (word: string) => string;
    saveSvg: string;
    copySvg: string;
    copiedSvg: string;
    footer: string;
  };
  right: {
    fontTitle: string;
    fontSub: string;
    groups: {
      cell: string;
      counter: string;
      form: string;
      slant: string;
      rows: string;
      columns: string;
    };
    sliders: {
      width: string;
      height: string;
      shiftX: string;
      shiftY: string;
      roundOuter: string;
      roundInner: string;
      chamferW: string;
      chamferH: string;
      verticals: string;
      horizontals: string;
      tracking: string;
    };
    steppers: {
      rowCount: (n: number) => string;
      addOnTop: string;
      belowBaseline: (n: number) => string;
      colCount: (n: number) => string;
      addLeft: string;
    };
    inspector: {
      wordmark: string;
      letter: string;
      name: string;
      character: string;
      duplicate: string;
      linkLetters: (n: number) => string;
      linkLettersTitle: string;
      clear: string;
      delete: string;
    };
  };
  modals: {
    closeEsc: string;
    docsHeading: string;
    docsIntroTitle: string;
    docsIntroBody: string;
    docsLinkTitle: string;
    docsLinkBody: string;
    docsShortcutsTitle: string;
    docsShortcutsBody: string;
    partsHeading: string;
    targetLabel: string;
    wordmarkName: (name: string) => string;
    letterChar: (char: string) => string;
    svgShapes: string;
    activeCells: string;
    bridges: string;
    cutsLinked: string;
    bbox: string;
    dumpJson: string;
    importJson: string;
    resetPresets: string;
    jsonLoadedMsg: string;
    importOkMsg: string;
    importErrMsg: string;
    resetOkMsg: string;
    jsonPlaceholder: string;
  };
}

export const UI_STRINGS: Record<UiLocale, UiStrings> = {
  zh: {
    topbar: {
      saved: '已保存',
      saving: '保存中...',
      docs: '说明',
      parts: '部件',
      accentYellow: '信号黄',
      accentRed: '信号红',
      accentGroupLabel: '主题强调色',
      surfaceGroupLabel: '明暗模式',
      localeGroupLabel: '界面语言',
      light: '浅色',
      dark: '深色',
      zhLabel: '中',
      enLabel: 'EN',
    },
    left: {
      badgeMeta: '参数化双轨网格字体系统 ◢ GRID TYPE',
      overview: '总览',
      selectFont: '选择字体',
      fontNameLabel: '字体名称',
      fontNameHint: '字体名称 • 点击修改',
      newFont: '新建字体',
      duplicateFont: '复制字体',
      wordmarks: '字标',
      wordmarksTip: '先在宽网格绘制完整词标，再切分为单字。',
      newWordmark: '新建字标',
      letters: '单字',
      newLetter: '新建单字',
      lettersHint:
        '拖拽单字到画布保持联动；拖到已有联动上可替换，按住 Alt 复制。◢ 拖拽 → A/01',
      letterTileTitle: (char, cp) =>
        `单字 "${char}" (u+${cp}) — 拖入字标画布`,
      colophonDevice: '方向控制单元 ◢ 45MM',
      colophonGrid: '— 网格 / 轨道 / 单元格',
      colophonReg: '编号 01–07 / FORM NO. 2097',
      slantShort: (deg) => `斜切 ${deg}°`,
      roundShort: (pct) => `圆角 ${pct}%`,
    },
    overview: {
      summary: (name, wmCount, letterCount) =>
        `${name} — ${wmCount} 个字标 / ${letterCount} 个单字`,
      backToEditor: '返回编辑器',
      wordmarks: '字标',
      newWordmarkBtn: '+ 新建字标',
      letters: '单字',
      newLetterBtn: '+ 新建单字',
      colsCount: (cols) => `${cols} 列`,
    },
    editor: {
      title: '编辑器',
      wordmarkTag: '字标',
      letterTag: '单字',
      cols: '列',
      rows: '行',
      cell: '单元',
      counter: '字怀',
      linkedIn: (n) => `已联动 ${n} 处 ∞`,
      focus: '专注',
      viewClean: '纯净预览',
      kern: '字距',
      cutKerningTitle: (idx) => `切口 #${idx} 字距微调 %`,
      done: '完成',
      unlinkTitle: '点击 ∞ 解除联动，转为独立可编辑单元格',
      zoomOut: '缩小',
      zoomReset: '重置适配',
      zoomIn: '放大',
      footerLeft: '选区 ◢ 网格 ◢ 轨道 ◢ 单元 ◢ 切角 ◢ MITER M0-1',
      hintConnect: '拖拽单元格 → 单元格连接斜腿或笔画',
      hintSelect: '拖拽框选 • Shift+点击多选',
      hintDefault: '滚轮缩放 • 空格+拖拽平移',
    },
    cellInspector: {
      selectedCount: (n) => `已选 ${n} 格`,
      modeAriaLabel: '单元格图元模式',
      modes: {
        all: '全部图元',
        corner: '三角形与斜杠',
        trim: '半格与梯形',
        arc: '1/4 圆弧',
      },
      shapes: {
        empty: '空',
        full: '实心方块',
        'tri-tl': '左上直角三角形',
        'tri-tr': '右上直角三角形',
        'tri-bl': '左下直角三角形',
        'tri-br': '右下直角三角形',
        'diag-slash': '斜杠 /',
        'diag-backslash': '反斜杠 \\',
        'half-top': '上半格',
        'half-bottom': '下半格',
        'half-left': '左半格',
        'half-right': '右半格',
        'trap-tl': '左上斜切梯形',
        'trap-tr': '右上斜切梯形',
        'trap-bl': '左下斜切梯形',
        'trap-br': '右下斜切梯形',
        'arc-tl': '左上 1/4 圆弧',
        'arc-tr': '右上 1/4 圆弧',
        'arc-bl': '左下 1/4 圆弧',
        'arc-br': '右下 1/4 圆弧',
      },
      clear: '清除',
      connect: '连通',
      separate: '分离',
      chamfer: '倒角',
      chamferTitle: '对接触所选单元格的外角应用字体倒角 W/H',
      noCurve: '禁用圆角',
      noCurveTitle: '保持所选单元格内外角为锐角',
    },
    tools: {
      select: '选择',
      fill: '填充',
      connect: '连接',
      split: '切分',
      arc: '圆弧',
      tilt: '斜切',
      undo: '撤销',
      redo: '重做',
      undoTitle: '撤销 (⌘Z / Ctrl+Z)',
      redoTitle: '重做 (⇧⌘Z / Ctrl+Shift+Z)',
    },
    preview: {
      placeholder: '输入测试词实时预览...',
      ariaInput: '测试词输入',
      keepAsTestWord: '存为测试词',
      swatchAriaLabel: '预览配色方案',
      swatches: {
        0: '深底 + 主题色',
        1: '深底 + 白字',
        2: '浅底 + 黑字',
        3: '主题底 + 黑字',
      },
      tracking: '字距',
      hidePreview: '隐藏预览',
      showPreview: '显示预览',
      missing: (n) => `缺 ${n} 字`,
      removeWordAria: (word) => `移除 ${word}`,
      saveSvg: '保存 SVG',
      copySvg: '复制 SVG',
      copiedSvg: '已复制 ✓',
      footer:
        '导出 ◢ 单形单路径 ◢ FILL CURRENTCOLOR ◢ 自动 VIEWBOX ◢ © GT 2026',
    },
    right: {
      fontTitle: '字体参数',
      fontSub: '全局生效 ◢ 所有字标与单字 ◢ REV 0096',
      groups: {
        cell: '单元格',
        counter: '字怀',
        form: '形态',
        slant: '倾斜',
        rows: '行网格',
        columns: '列网格',
      },
      sliders: {
        width: '宽度',
        height: '高度',
        shiftX: '水平偏移',
        shiftY: '垂直偏移',
        roundOuter: '外圆角',
        roundInner: '内圆角',
        chamferW: '倒角宽',
        chamferH: '倒角高',
        verticals: '纵向倾斜',
        horizontals: '横向倾斜',
        tracking: '字距',
      },
      steppers: {
        rowCount: (n) => `行数 ${n}`,
        addOnTop: '顶部加行',
        belowBaseline: (n) => `基线下行数 ${n}`,
        colCount: (n) => `列数 ${n}`,
        addLeft: '左侧加列',
      },
      inspector: {
        wordmark: '字标',
        letter: '单字',
        name: '名称',
        character: '字符',
        duplicate: '复制',
        linkLetters: (n) => `关联单字 (${n})`,
        linkLettersTitle: '按 / 切分线切开并生成联动单字',
        clear: '清空',
        delete: '删除',
      },
    },
    modals: {
      closeEsc: '关闭 [ESC]',
      docsHeading: 'GT-2097 ◢ 操作指南',
      docsIntroTitle: '双轨网格引擎：',
      docsIntroBody:
        '点击行列顶部的方块可在 ■ 笔画轨（Cell）与 □ 字怀轨（Counter）之间切换，配合右侧「字体参数」滑块即可让所有字标与单字实时同步变形。',
      docsLinkTitle: '字标 ↔ 单字双向联动：',
      docsLinkBody:
        '先在宽网格上画出完整词标，点击列标题之间的小圆点插入 / 切分线（点击「字距」可单独调整该字对间距如 -10%），再点击右下角「关联单字 (N)」即可拆成可复用的 ∞ 联动单字；也可直接把左侧「单字」拖入画布（按住 Alt 拖入为独立副本）。',
      docsShortcutsTitle: '快捷键：',
      docsShortcutsBody:
        'V 选择 • F 填充 • S 连接/斜腿桥接 • T 切分三角（Shift 切换斜杠）• O 1/4 圆弧 • K 梯形斜切 • ⌘Z 撤销 • ⇧⌘Z 重做 • Delete 清除选中格 • 空格+拖拽 平移 • 滚轮 缩放。',
      partsHeading: '矢量部件与工程数据',
      targetLabel: '当前对象',
      wordmarkName: (name) => `字标 "${name}"`,
      letterChar: (char) => `单字 "${char}"`,
      svgShapes: 'SVG 路径数',
      activeCells: '已填单元格',
      bridges: '桥接笔画数',
      cutsLinked: '切分 / 联动',
      bbox: '包围盒尺寸',
      dumpJson: '导出工程 JSON',
      importJson: '导入下方 JSON',
      resetPresets: '恢复默认预设',
      jsonLoadedMsg: '已导出当前工程 JSON。',
      importOkMsg: '工程 JSON 导入成功。',
      importErrMsg: 'JSON 格式无效，请检查后重试。',
      resetOkMsg: '已恢复为内置默认预设字体。',
      jsonPlaceholder:
        '点击「导出工程 JSON」查看或备份全部字体数据，或粘贴 JSON 到此处后点击「导入下方 JSON」...',
    },
  },
  en: {
    topbar: {
      saved: 'Saved',
      saving: 'Saving...',
      docs: 'Docs',
      parts: 'Parts',
      accentYellow: 'Signal Yellow',
      accentRed: 'tDR Signal Red',
      accentGroupLabel: 'Accent Color',
      surfaceGroupLabel: 'Surface Mode',
      localeGroupLabel: 'UI Language',
      light: 'Light',
      dark: 'Dark',
      zhLabel: '中',
      enLabel: 'EN',
    },
    left: {
      badgeMeta: 'ALTERNATE GFX FOR GRID TYPE WORLDWIDE ◢ SUPPLIED AS IS',
      overview: 'Overview',
      selectFont: 'Select Font',
      fontNameLabel: 'Font name',
      fontNameHint: 'Font name • edit',
      newFont: 'New font',
      duplicateFont: 'Duplicate font',
      wordmarks: 'Wordmarks',
      wordmarksTip:
        'Draw a whole word on a wide grid, then cut the letters out of it.',
      newWordmark: 'New wordmark',
      letters: 'Letters',
      newLetter: 'New letter',
      lettersHint:
        'Drag letters into the wordmark; they stay linked. Onto a mark: replace. Alt: copy. ◢ drag → A/01',
      letterTileTitle: (char, cp) =>
        `Letter "${char}" (u+${cp}) — drag to wordmark`,
      colophonDevice: 'DIRECTIONAL DEVICE ◢ 45MM',
      colophonGrid: '— GRID / TRACK / CELL',
      colophonReg: 'REG. 01–07 / FORM NO. 2097',
      slantShort: (deg) => `Slant ${deg}°`,
      roundShort: (pct) => `Rnd ${pct}%`,
    },
    overview: {
      summary: (name, wmCount, letterCount) =>
        `${name} — ${wmCount} Wordmarks / ${letterCount} Letters`,
      backToEditor: 'Back to Editor',
      wordmarks: 'Wordmarks',
      newWordmarkBtn: '+ New wordmark',
      letters: 'Letters',
      newLetterBtn: '+ New letter',
      colsCount: (cols) => `${cols} cols`,
    },
    editor: {
      title: 'Editor',
      wordmarkTag: 'WORDMARK',
      letterTag: 'LETTER',
      cols: 'COLS',
      rows: 'ROWS',
      cell: 'CELL',
      counter: 'COUNTER',
      linkedIn: (n) => `Linked in ${n} ${n === 1 ? 'place' : 'places'} ∞`,
      focus: 'Focus',
      viewClean: 'View clean',
      kern: 'kern',
      cutKerningTitle: (idx) => `CUT #${idx} KERNING %`,
      done: 'Done',
      unlinkTitle: 'Click ∞ to unlink into editable cells',
      zoomOut: 'Zoom out',
      zoomReset: 'Reset fit',
      zoomIn: 'Zoom in',
      footerLeft: 'SEL ◢ GRID ◢ TRACKS ◢ CELLS ◢ TRIMS ◢ MITER M0-1',
      hintConnect: 'DRAG CELL → CELL TO BRIDGE',
      hintSelect: 'DRAG TO MARQUEE • SHIFT+CLICK MULTI',
      hintDefault: 'SCROLL ZOOM • SPACE+DRAG PAN',
    },
    cellInspector: {
      selectedCount: (n) => `${n} ${n === 1 ? 'cell' : 'cells'}`,
      modeAriaLabel: 'Cell geometry mode',
      modes: {
        all: 'Corner to corner',
        corner: 'Triangles & Slashes',
        trim: 'Halves & Trims',
        arc: 'Quarter Arcs',
      },
      shapes: {
        empty: 'empty',
        full: 'full',
        'tri-tl': 'tri-tl',
        'tri-tr': 'tri-tr',
        'tri-bl': 'tri-bl',
        'tri-br': 'tri-br',
        'diag-slash': 'diag-slash',
        'diag-backslash': 'diag-backslash',
        'half-top': 'half-top',
        'half-bottom': 'half-bottom',
        'half-left': 'half-left',
        'half-right': 'half-right',
        'trap-tl': 'trap-tl',
        'trap-tr': 'trap-tr',
        'trap-bl': 'trap-bl',
        'trap-br': 'trap-br',
        'arc-tl': 'arc-tl',
        'arc-tr': 'arc-tr',
        'arc-bl': 'arc-bl',
        'arc-br': 'arc-br',
      },
      clear: 'Clear',
      connect: 'Connect',
      separate: 'Separate',
      chamfer: 'Chamfer',
      chamferTitle: 'Use Font Chamfer W/H on outer corners touching selected cells',
      noCurve: 'no curve',
      noCurveTitle: 'Keep outer/inner corners sharp on selected cells',
    },
    tools: {
      select: 'Select',
      fill: 'Fill',
      connect: 'Connect',
      split: 'Split',
      arc: 'Arc',
      tilt: 'Tilt',
      undo: '⌘Z',
      redo: '⇧⌘Z',
      undoTitle: 'Undo (⌘Z / Ctrl+Z)',
      redoTitle: 'Redo (⇧⌘Z / Ctrl+Shift+Z)',
    },
    preview: {
      placeholder: 'Type test word...',
      ariaInput: 'Test word input',
      keepAsTestWord: 'Keep as test word',
      swatchAriaLabel: 'Preview swatches',
      swatches: {
        0: 'Dark + Accent',
        1: 'Dark + White',
        2: 'Light + Black',
        3: 'Accent + Black',
      },
      tracking: 'Tracking',
      hidePreview: 'Hide preview',
      showPreview: 'Show preview',
      missing: (n) => `${n} missing`,
      removeWordAria: (word) => `Remove ${word}`,
      saveSvg: 'Save SVG',
      copySvg: 'Copy SVG',
      copiedSvg: 'Copied SVG ✓',
      footer:
        'EXPORT ◢ 1 PATH PER SHAPE ◢ FILL CURRENTCOLOR ◢ VIEWBOX AUTO ◢ © GT 2026 ◢ DESIGNER SUGGESTION: MANUAL LOGO USE.',
    },
    right: {
      fontTitle: 'Font',
      fontSub: 'APPLIES TO ALL LETTERS ◢ SET/GLOBAL ◢ REV 0096',
      groups: {
        cell: 'Cell',
        counter: 'Counter',
        form: 'Form',
        slant: 'Slant',
        rows: 'Rows',
        columns: 'Columns',
      },
      sliders: {
        width: 'Width',
        height: 'Height',
        shiftX: 'Shift x',
        shiftY: 'Shift y',
        roundOuter: 'Round outer',
        roundInner: 'Round inner',
        chamferW: 'Chamfer W',
        chamferH: 'Chamfer H',
        verticals: 'Verticals',
        horizontals: 'Horizontals',
        tracking: 'Tracking',
      },
      steppers: {
        rowCount: (n) => `Count ${n}`,
        addOnTop: 'Add on top',
        belowBaseline: (n) => `Below baseline ${n}`,
        colCount: (n) => `Count ${n}`,
        addLeft: 'Add left',
      },
      inspector: {
        wordmark: 'Wordmark',
        letter: 'Letter',
        name: 'Name',
        character: 'Character',
        duplicate: 'Duplicate',
        linkLetters: (n) => `Link letters (${n})`,
        linkLettersTitle: 'Slice segments at / cuts into linked 02 Letters',
        clear: 'Clear',
        delete: 'Delete',
      },
    },
    modals: {
      closeEsc: 'Close [ESC]',
      docsHeading: 'GT-2097 ◢ GRID TYPE MANUAL',
      docsIntroTitle: 'Dual-Track Grid Engine:',
      docsIntroBody:
        'Toggle any column or row header between ■ Cell (stem thickness) and □ Counter (interior gap scaled by Counter W/H %). Sliders in 06 Font morph every wordmark and letter in real time.',
      docsLinkTitle: 'Wordmark ↔ Letter Linking:',
      docsLinkBody:
        'Draw an entire wordmark on a wide grid, click the dots between column headers to place / cuts (and click kern for pair overrides like -10%), then press Link letters (N) in panel 07 to extract live-linked ∞ glyphs into 02 Letters. You can also drag letters from 02 directly onto the editor (hold Alt to drop an unlinked copy).',
      docsShortcutsTitle: 'Shortcuts:',
      docsShortcutsBody:
        'V Select • F Fill • S Connect / Diagonal Bridge • T Split Triangle (Shift for slash) • O Quarter Arc • K Tilt/Trim • ⌘Z Undo • ⇧⌘Z Redo • Delete Clear selected cells • Space+Drag Pan • Wheel Zoom.',
      partsHeading: 'VECTOR PARTS & PROJECT DATA',
      targetLabel: 'TARGET',
      wordmarkName: (name) => `Wordmark "${name}"`,
      letterChar: (char) => `Letter "${char}"`,
      svgShapes: 'SVG SHAPES',
      activeCells: 'ACTIVE CELLS',
      bridges: 'BRIDGES',
      cutsLinked: 'CUTS / LINKED',
      bbox: 'BBOX',
      dumpJson: 'Dump Project JSON',
      importJson: 'Import JSON Below',
      resetPresets: 'Reset Factory Presets',
      jsonLoadedMsg: 'Loaded current project JSON.',
      importOkMsg: 'Imported project JSON successfully.',
      importErrMsg: 'Invalid JSON format.',
      resetOkMsg: 'Reset all fonts to built-in presets.',
      jsonPlaceholder:
        "Click 'Dump Project JSON' to inspect/backup all fonts, or paste exported JSON here and click 'Import JSON Below'...",
    },
  },
};
