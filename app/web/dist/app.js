(() => {
  // src/core/state.ts
  var SUMMARY_STALE_AT = 3;
  var LAYOUT_KEYS = [
    "font_size",
    "line_height",
    "cue_gap",
    "cue_width",
    "font_family",
    "cue_tools",
    "split",
    "sidebar",
    "lib_w",
    "ai_dock",
    "ai_hidden",
    "ai_w",
    "video_h",
    "video_hidden",
    "subs_hidden",
    "text_styles"
  ];
  var S = {
    settings: null,
    doubaoModels: {},
    chatProviders: [],
    providerNames: {},
    teachers: [],
    defaultTemplate: "",
    aiTasks: [],
    efforts: [""],
    effortProviders: [],
    geminiPlanA: {},
    path: null,
    doc: null,
    info: null,
    mode: "media",
    view: "course",
    rev: 0,
    docStale: false,
    summaryChanges: 0,
    summaryOutdated: false,
    pending: [],
    dirty: false,
    saving: null,
    saveTimer: null,
    lastSaved: null,
    active: -1,
    editing: null,
    userScrollAt: 0,
    undo: [],
    redo: [],
    sumUndo: [],
    sumRedo: [],
    undoTarget: "cues",
    job: null,
    jobInfo: null,
    detached: /* @__PURE__ */ new Map(),
    activeJobs: /* @__PURE__ */ new Map(),
    hits: [],
    hitPos: -1,
    searchQuery: "",
    chatAbort: null,
    lib: [],
    libError: "",
    libFilter: "all",
    libSelectMode: false,
    libSelected: /* @__PURE__ */ new Set(),
    resumeAt: 0,
    resumePending: false,
    loopIdx: null,
    frameUrls: {},
    bg: [],
    bgPaused: false,
    bgWant: {},
    closing: false,
    conflictAsking: false,
    cancelPipeline: false,
    update: null,
    updateJob: null,
    bookPage: 1,
    bookZoomed: false,
    bkSrc: "orig",
    bkNoteTab: "note",
    bkChatScope: "chapter",
    bkReadingChapter: null,
    bkChapterEditing: false,
    bkDirty: false,
    bkSaveTimer: null
  };

  // node_modules/dompurify/dist/purify.es.mjs
  function _OverloadYield(e, d) {
    this.v = e, this.k = d;
  }
  function _arrayLikeToArray(r, a) {
    (null == a || a > r.length) && (a = r.length);
    for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
    return n;
  }
  function _iterableToArrayLimit(r, t) {
    var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
    if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r;
    if (null != e) {
      var l, n, i, a, u = [], o = true, f = false;
      try {
        if (i = (e = e.call(r)).next, 0 === t) {
          if (Object(e) !== e) return;
          o = false;
        } else for (; !(o = (l = i.call(e)).done) && (u.push(l.value), u.length !== t); o = true) ;
      } catch (r2) {
        f = true, n = r2;
      } finally {
        try {
          if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return;
        } finally {
          if (f) throw n;
        }
      }
      return u;
    }
  }
  function _nonIterableRest() {
    throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _slicedToArray(r, e) {
    return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();
  }
  function _unsupportedIterableToArray(r, a) {
    if (r) {
      if ("string" == typeof r) return _arrayLikeToArray(r, a);
      var t = {}.toString.call(r).slice(8, -1);
      return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
    }
  }
  function AsyncGenerator(e) {
    var t, n;
    function resume(t2, n2) {
      try {
        var r = e[t2](n2), o = r.value, u = o instanceof _OverloadYield;
        Promise.resolve(u ? o.v : o).then(function(n3) {
          if (u) {
            var i = "return" === t2 && o.k ? t2 : "next";
            if (!o.k || n3.done) return resume(i, n3);
            n3 = e[i](n3).value;
          }
          settle(!!r.done, n3);
        }, function(e2) {
          resume("throw", e2);
        });
      } catch (e2) {
        settle(2, e2);
      }
    }
    function settle(e2, r) {
      2 === e2 ? t.reject(r) : t.resolve({
        value: r,
        done: e2
      }), (t = t.next) ? resume(t.key, t.arg) : n = null;
    }
    this._invoke = function(e2, r) {
      return new Promise(function(o, u) {
        var i = {
          key: e2,
          arg: r,
          resolve: o,
          reject: u,
          next: null
        };
        n ? n = n.next = i : (t = n = i, resume(e2, r));
      });
    }, "function" != typeof e.return && (this.return = void 0);
  }
  AsyncGenerator.prototype["function" == typeof Symbol && Symbol.asyncIterator || "@@asyncIterator"] = function() {
    return this;
  }, AsyncGenerator.prototype.next = function(e) {
    return this._invoke("next", e);
  }, AsyncGenerator.prototype.throw = function(e) {
    return this._invoke("throw", e);
  }, AsyncGenerator.prototype.return = function(e) {
    return this._invoke("return", e);
  };
  var entries = Object.entries;
  var objectKeys = Object.keys;
  var setPrototypeOf = Object.setPrototypeOf;
  var isFrozen = Object.isFrozen;
  var getPrototypeOf = Object.getPrototypeOf;
  var getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
  var freeze = Object.freeze;
  var seal = Object.seal;
  var create = Object.create;
  var _ref = typeof Reflect !== "undefined" && Reflect;
  var apply = _ref.apply;
  var construct = _ref.construct;
  if (!freeze) freeze = function freeze2(x) {
    return x;
  };
  if (!seal) seal = function seal2(x) {
    return x;
  };
  if (!apply) apply = function apply2(func, thisArg) {
    for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
    return func.apply(thisArg, args);
  };
  if (!construct) construct = function construct2(Func) {
    for (var _len2 = arguments.length, args = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) args[_key2 - 1] = arguments[_key2];
    return new Func(...args);
  };
  var arrayForEach = unapply(Array.prototype.forEach);
  var arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
  var arrayPop = unapply(Array.prototype.pop);
  var arrayPush = unapply(Array.prototype.push);
  var arraySlice = unapply(Array.prototype.slice);
  var arraySplice = unapply(Array.prototype.splice);
  var arrayIsArray = Array.isArray;
  var setCreate = unconstruct(Set);
  var setAdd = unapply(Set.prototype.add);
  var setHas = unapply(Set.prototype.has);
  var setDelete = unapply(Set.prototype.delete);
  var mapCreate = unconstruct(Map);
  var mapGet = unapply(Map.prototype.get);
  var mapSet = unapply(Map.prototype.set);
  var stringToLowerCase = unapply(String.prototype.toLowerCase);
  var stringToString = unapply(String.prototype.toString);
  var stringMatch = unapply(String.prototype.match);
  var stringReplace = unapply(String.prototype.replace);
  var stringIndexOf = unapply(String.prototype.indexOf);
  var stringTrim = unapply(String.prototype.trim);
  var numberToString = unapply(Number.prototype.toString);
  var booleanToString = unapply(Boolean.prototype.toString);
  var bigintToString = typeof BigInt === "undefined" ? null : unapply(BigInt.prototype.toString);
  var symbolToString = typeof Symbol === "undefined" ? null : unapply(Symbol.prototype.toString);
  var objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
  var objectToString = unapply(Object.prototype.toString);
  var regExpTestRaw = RegExp.prototype.test;
  var regExpTest = function regExpTest2(regExp, value) {
    if (regExp instanceof RegExp) regExp.lastIndex = 0;
    return apply(regExpTestRaw, regExp, [value]);
  };
  var typeErrorCreate = unconstruct(TypeError);
  function unapply(func) {
    return function(thisArg) {
      for (var _len3 = arguments.length, args = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) args[_key3 - 1] = arguments[_key3];
      return apply(func, thisArg, args);
    };
  }
  function unconstruct(Func) {
    return function() {
      for (var _len4 = arguments.length, args = new Array(_len4), _key4 = 0; _key4 < _len4; _key4++) args[_key4] = arguments[_key4];
      return construct(Func, args);
    };
  }
  function addToSet(set, array) {
    let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
    if (setPrototypeOf) setPrototypeOf(set, null);
    if (!arrayIsArray(array)) return set;
    let l = array.length;
    while (l--) {
      let element = array[l];
      if (typeof element === "string") {
        const lcElement = transformCaseFunc(element);
        if (lcElement !== element) {
          if (!isFrozen(array)) array[l] = lcElement;
          element = lcElement;
        }
      }
      set[element] = true;
    }
    return set;
  }
  function cleanArray(array) {
    for (let index = 0; index < array.length; index++) if (!objectHasOwnProperty(array, index)) array[index] = null;
    return array;
  }
  function clone(object) {
    const newObject = create(null);
    for (const _ref2 of entries(object)) {
      var _ref3 = _slicedToArray(_ref2, 2);
      const property = _ref3[0];
      const value = _ref3[1];
      if (objectHasOwnProperty(object, property)) {
        if (arrayIsArray(value)) newObject[property] = cleanArray(value);
        else if (value && typeof value === "object" && value.constructor === Object) newObject[property] = clone(value);
        else newObject[property] = value;
      }
    }
    return newObject;
  }
  function cloneSet(set) {
    const newSet = create(null);
    const keys = objectKeys(set);
    let l = keys.length;
    while (l--) newSet[keys[l]] = set[keys[l]];
    return newSet;
  }
  function stringifyValue(value) {
    switch (typeof value) {
      case "string":
        return value;
      case "number":
        return numberToString(value);
      case "boolean":
        return booleanToString(value);
      case "bigint":
        return bigintToString ? bigintToString(value) : "0";
      case "symbol":
        return symbolToString ? symbolToString(value) : "Symbol()";
      case "undefined":
        return objectToString(value);
      case "function":
      case "object": {
        if (value === null) return objectToString(value);
        const valueAsRecord = value;
        const valueToString = lookupGetter(valueAsRecord, "toString");
        if (typeof valueToString === "function") {
          const stringified = valueToString(valueAsRecord);
          return typeof stringified === "string" ? stringified : objectToString(stringified);
        }
        return objectToString(value);
      }
      default:
        return objectToString(value);
    }
  }
  function lookupGetter(object, prop) {
    while (object !== null) {
      const desc = getOwnPropertyDescriptor(object, prop);
      if (desc) {
        if (desc.get) return unapply(desc.get);
        if (typeof desc.value === "function") return unapply(desc.value);
      }
      object = getPrototypeOf(object);
    }
    function fallbackValue() {
      return null;
    }
    return fallbackValue;
  }
  function lookupAccessor(object, prop) {
    while (object !== null) {
      const desc = getOwnPropertyDescriptor(object, prop);
      if (desc) return desc.get ? unapply(desc.get) : null;
      object = getPrototypeOf(object);
    }
    return null;
  }
  function isRegex(value) {
    if (!value) return false;
    try {
      regExpTest(value, "");
      return true;
    } catch (_unused) {
      return false;
    }
  }
  var html$1 = freeze([
    "a",
    "abbr",
    "acronym",
    "address",
    "area",
    "article",
    "aside",
    "audio",
    "b",
    "bdi",
    "bdo",
    "big",
    "blink",
    "blockquote",
    "body",
    "br",
    "button",
    "canvas",
    "caption",
    "center",
    "cite",
    "code",
    "col",
    "colgroup",
    "content",
    "data",
    "datalist",
    "dd",
    "decorator",
    "del",
    "details",
    "dfn",
    "dialog",
    "dir",
    "div",
    "dl",
    "dt",
    "element",
    "em",
    "fieldset",
    "figcaption",
    "figure",
    "font",
    "footer",
    "form",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "head",
    "header",
    "hgroup",
    "hr",
    "html",
    "i",
    "img",
    "input",
    "ins",
    "kbd",
    "label",
    "legend",
    "li",
    "main",
    "map",
    "mark",
    "marquee",
    "menu",
    "menuitem",
    "meter",
    "nav",
    "nobr",
    "ol",
    "optgroup",
    "option",
    "output",
    "p",
    "picture",
    "pre",
    "progress",
    "q",
    "rp",
    "rt",
    "ruby",
    "s",
    "samp",
    "search",
    "section",
    "select",
    "shadow",
    "slot",
    "small",
    "source",
    "spacer",
    "span",
    "strike",
    "strong",
    "style",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "template",
    "textarea",
    "tfoot",
    "th",
    "thead",
    "time",
    "tr",
    "track",
    "tt",
    "u",
    "ul",
    "var",
    "video",
    "wbr"
  ]);
  var svg$1 = freeze([
    "svg",
    "a",
    "altglyph",
    "altglyphdef",
    "altglyphitem",
    "animatecolor",
    "animatemotion",
    "animatetransform",
    "circle",
    "clippath",
    "defs",
    "desc",
    "ellipse",
    "filter",
    "font",
    "g",
    "glyph",
    "glyphref",
    "hkern",
    "image",
    "line",
    "lineargradient",
    "marker",
    "mask",
    "metadata",
    "mpath",
    "path",
    "pattern",
    "polygon",
    "polyline",
    "radialgradient",
    "rect",
    "stop",
    "style",
    "switch",
    "symbol",
    "text",
    "textpath",
    "title",
    "tref",
    "tspan",
    "view",
    "vkern"
  ]);
  var svgFilters = freeze([
    "feBlend",
    "feColorMatrix",
    "feComponentTransfer",
    "feComposite",
    "feConvolveMatrix",
    "feDiffuseLighting",
    "feDisplacementMap",
    "feDistantLight",
    "feDropShadow",
    "feFlood",
    "feFuncA",
    "feFuncB",
    "feFuncG",
    "feFuncR",
    "feGaussianBlur",
    "feImage",
    "feMerge",
    "feMergeNode",
    "feMorphology",
    "feOffset",
    "fePointLight",
    "feSpecularLighting",
    "feSpotLight",
    "feTile",
    "feTurbulence"
  ]);
  var svgDisallowed = freeze([
    "animate",
    "color-profile",
    "cursor",
    "discard",
    "font-face",
    "font-face-format",
    "font-face-name",
    "font-face-src",
    "font-face-uri",
    "foreignobject",
    "hatch",
    "hatchpath",
    "mesh",
    "meshgradient",
    "meshpatch",
    "meshrow",
    "missing-glyph",
    "script",
    "set",
    "solidcolor",
    "unknown",
    "use"
  ]);
  var mathMl$1 = freeze([
    "math",
    "menclose",
    "merror",
    "mfenced",
    "mfrac",
    "mglyph",
    "mi",
    "mlabeledtr",
    "mmultiscripts",
    "mn",
    "mo",
    "mover",
    "mpadded",
    "mphantom",
    "mroot",
    "mrow",
    "ms",
    "mspace",
    "msqrt",
    "mstyle",
    "msub",
    "msup",
    "msubsup",
    "mtable",
    "mtd",
    "mtext",
    "mtr",
    "munder",
    "munderover",
    "mprescripts"
  ]);
  var mathMlDisallowed = freeze([
    "maction",
    "maligngroup",
    "malignmark",
    "mlongdiv",
    "mscarries",
    "mscarry",
    "msgroup",
    "mstack",
    "msline",
    "msrow",
    "semantics",
    "annotation",
    "annotation-xml",
    "mprescripts",
    "none"
  ]);
  var text = freeze(["#text"]);
  var html = freeze([
    "accept",
    "action",
    "align",
    "alt",
    "autocapitalize",
    "autocomplete",
    "autopictureinpicture",
    "autoplay",
    "background",
    "bgcolor",
    "border",
    "capture",
    "cellpadding",
    "cellspacing",
    "checked",
    "cite",
    "class",
    "clear",
    "color",
    "cols",
    "colspan",
    "command",
    "commandfor",
    "controls",
    "controlslist",
    "coords",
    "crossorigin",
    "datetime",
    "decoding",
    "default",
    "dir",
    "disabled",
    "disablepictureinpicture",
    "disableremoteplayback",
    "download",
    "draggable",
    "enctype",
    "enterkeyhint",
    "exportparts",
    "face",
    "for",
    "headers",
    "height",
    "hidden",
    "high",
    "href",
    "hreflang",
    "id",
    "inert",
    "inputmode",
    "integrity",
    "ismap",
    "kind",
    "label",
    "lang",
    "list",
    "loading",
    "loop",
    "low",
    "max",
    "maxlength",
    "media",
    "method",
    "min",
    "minlength",
    "multiple",
    "muted",
    "name",
    "nonce",
    "noshade",
    "novalidate",
    "nowrap",
    "open",
    "optimum",
    "part",
    "pattern",
    "placeholder",
    "playsinline",
    "popover",
    "popovertarget",
    "popovertargetaction",
    "poster",
    "preload",
    "pubdate",
    "radiogroup",
    "readonly",
    "rel",
    "required",
    "rev",
    "reversed",
    "role",
    "rows",
    "rowspan",
    "spellcheck",
    "scope",
    "selected",
    "shape",
    "size",
    "sizes",
    "slot",
    "span",
    "srclang",
    "start",
    "src",
    "srcset",
    "step",
    "style",
    "summary",
    "tabindex",
    "title",
    "translate",
    "type",
    "usemap",
    "valign",
    "value",
    "width",
    "wrap",
    "xmlns"
  ]);
  var svg = freeze([
    "accent-height",
    "accumulate",
    "additive",
    "alignment-baseline",
    "amplitude",
    "ascent",
    "attributename",
    "attributetype",
    "azimuth",
    "basefrequency",
    "baseline-shift",
    "begin",
    "bias",
    "by",
    "class",
    "clip",
    "clippathunits",
    "clip-path",
    "clip-rule",
    "color",
    "color-interpolation",
    "color-interpolation-filters",
    "color-profile",
    "color-rendering",
    "cx",
    "cy",
    "d",
    "dx",
    "dy",
    "diffuseconstant",
    "direction",
    "display",
    "divisor",
    "dominant-baseline",
    "dur",
    "edgemode",
    "elevation",
    "end",
    "exponent",
    "fill",
    "fill-opacity",
    "fill-rule",
    "filter",
    "filterunits",
    "flood-color",
    "flood-opacity",
    "font-family",
    "font-size",
    "font-size-adjust",
    "font-stretch",
    "font-style",
    "font-variant",
    "font-weight",
    "fx",
    "fy",
    "g1",
    "g2",
    "glyph-name",
    "glyphref",
    "gradientunits",
    "gradienttransform",
    "height",
    "href",
    "id",
    "image-rendering",
    "in",
    "in2",
    "intercept",
    "k",
    "k1",
    "k2",
    "k3",
    "k4",
    "kerning",
    "keypoints",
    "keysplines",
    "keytimes",
    "lang",
    "lengthadjust",
    "letter-spacing",
    "kernelmatrix",
    "kernelunitlength",
    "lighting-color",
    "local",
    "marker-end",
    "marker-mid",
    "marker-start",
    "markerheight",
    "markerunits",
    "markerwidth",
    "maskcontentunits",
    "maskunits",
    "max",
    "mask",
    "mask-type",
    "media",
    "method",
    "mode",
    "min",
    "name",
    "numoctaves",
    "offset",
    "operator",
    "opacity",
    "order",
    "orient",
    "orientation",
    "origin",
    "overflow",
    "paint-order",
    "path",
    "pathlength",
    "patterncontentunits",
    "patterntransform",
    "patternunits",
    "pointer-events",
    "points",
    "preservealpha",
    "preserveaspectratio",
    "primitiveunits",
    "r",
    "rx",
    "ry",
    "radius",
    "refx",
    "refy",
    "repeatcount",
    "repeatdur",
    "restart",
    "result",
    "rotate",
    "scale",
    "seed",
    "shape-rendering",
    "slope",
    "specularconstant",
    "specularexponent",
    "spreadmethod",
    "startoffset",
    "stddeviation",
    "stitchtiles",
    "stop-color",
    "stop-opacity",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "stroke-opacity",
    "stroke",
    "stroke-width",
    "style",
    "surfacescale",
    "systemlanguage",
    "tabindex",
    "tablevalues",
    "targetx",
    "targety",
    "transform",
    "transform-origin",
    "text-anchor",
    "text-decoration",
    "text-orientation",
    "text-rendering",
    "textlength",
    "type",
    "u1",
    "u2",
    "unicode",
    "values",
    "vector-effect",
    "viewbox",
    "visibility",
    "version",
    "vert-adv-y",
    "vert-origin-x",
    "vert-origin-y",
    "width",
    "word-spacing",
    "wrap",
    "writing-mode",
    "xchannelselector",
    "ychannelselector",
    "x",
    "x1",
    "x2",
    "xmlns",
    "y",
    "y1",
    "y2",
    "z",
    "zoomandpan"
  ]);
  var mathMl = freeze([
    "accent",
    "accentunder",
    "align",
    "bevelled",
    "close",
    "columnalign",
    "columnlines",
    "columnspacing",
    "columnspan",
    "denomalign",
    "depth",
    "dir",
    "display",
    "displaystyle",
    "encoding",
    "fence",
    "frame",
    "height",
    "href",
    "id",
    "largeop",
    "length",
    "linethickness",
    "lquote",
    "lspace",
    "mathbackground",
    "mathcolor",
    "mathsize",
    "mathvariant",
    "maxsize",
    "minsize",
    "movablelimits",
    "notation",
    "numalign",
    "open",
    "rowalign",
    "rowlines",
    "rowspacing",
    "rowspan",
    "rspace",
    "rquote",
    "scriptlevel",
    "scriptminsize",
    "scriptsizemultiplier",
    "selection",
    "separator",
    "separators",
    "stretchy",
    "subscriptshift",
    "supscriptshift",
    "symmetric",
    "voffset",
    "width",
    "xmlns"
  ]);
  var xml = freeze([
    "xlink:href",
    "xml:id",
    "xlink:title",
    "xml:space",
    "xmlns:xlink"
  ]);
  var MUSTACHE_EXPR = seal(/{{[\w\W]*|^[\w\W]*}}/g);
  var ERB_EXPR = seal(/<%[\w\W]*|^[\w\W]*%>/g);
  var TMPLIT_EXPR = seal(/\${[\w\W]*/g);
  var TMPL_MARKER = seal(/{{|}}|\${|<%|%>/);
  var NON_WHITESPACE = seal(/[^\t\n\f\r ]/);
  var NUL = seal(/\u0000/g);
  var DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
  var ARIA_ATTR = seal(/^aria-[\-\w]+$/);
  var IS_ALLOWED_URI = seal(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i);
  var IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
  var ATTR_WHITESPACE = seal(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g);
  var DOCTYPE_NAME = seal(/^html$/i);
  var CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
  var ELEMENT_MARKUP_PROBE = seal(/<[/\w!]/g);
  var COMMENT_MARKUP_PROBE = seal(/<[/\w]/g);
  var COMMENT_UNSAFE = seal(/<[/\w]|^-?>|--!?>|<!-$/g);
  var FALLBACK_TAG_CLOSE = seal(/<\/no(script|embed|frames)/i);
  var SELF_CLOSING_TAG = seal(/\/>/i);
  var ATTR_VALUE_BREAKOUT = seal(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i);
  var LEADING_WHITESPACE = seal(/^[\r\n\t ]+/);
  var NODE_TYPE = {
    element: 1,
    text: 3,
    processingInstruction: 7,
    comment: 8,
    document: 9,
    documentFragment: 11
  };
  var LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, [
    "style",
    "script",
    "xmp",
    "iframe",
    "noembed",
    "noframes",
    "plaintext",
    "noscript"
  ]));
  var ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ["textarea", "title"]));
  var VOID_ELEMENTS = freeze(addToSet({}, [
    "area",
    "base",
    "basefont",
    "bgsound",
    "br",
    "col",
    "embed",
    "frame",
    "hr",
    "img",
    "input",
    "keygen",
    "link",
    "meta",
    "param",
    "source",
    "track",
    "wbr"
  ]));
  var getGlobal = function getGlobal2() {
    return typeof window === "undefined" ? null : window;
  };
  var _createTrustedTypesPolicy = function _createTrustedTypesPolicy2(trustedTypes, purifyHostElement) {
    if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") return null;
    let suffix = null;
    const ATTR_NAME = "data-tt-policy-suffix";
    if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) suffix = purifyHostElement.getAttribute(ATTR_NAME);
    const policyName = "dompurify" + (suffix ? "#" + suffix : "");
    try {
      return trustedTypes.createPolicy(policyName, {
        createHTML(html3) {
          return html3;
        },
        createScriptURL(scriptUrl) {
          return scriptUrl;
        }
      });
    } catch (_) {
      console.warn("TrustedTypes policy " + policyName + " could not be created.");
      return null;
    }
  };
  var _createHooksMap = function _createHooksMap2() {
    return {
      afterSanitizeAttributes: [],
      afterSanitizeElements: [],
      afterSanitizeShadowDOM: [],
      beforeSanitizeAttributes: [],
      beforeSanitizeElements: [],
      beforeSanitizeShadowDOM: [],
      uponSanitizeAttribute: [],
      uponSanitizeElement: [],
      uponSanitizeShadowNode: []
    };
  };
  var _resolveSetOption = function _resolveSetOption2(cfg, key, fallback, options2) {
    return objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key]) ? addToSet(options2.base ? cloneSet(options2.base) : {}, cfg[key], options2.transform) : fallback;
  };
  var _resolveObjectOption = function _resolveObjectOption2(cfg, key, fallback) {
    const value = objectHasOwnProperty(cfg, key) ? cfg[key] : void 0;
    return value && typeof value === "object" ? clone(value) : fallback;
  };
  function createDOMPurify() {
    let window2 = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
    const DOMPurify = (root) => createDOMPurify(root);
    DOMPurify.version = "3.5.1";
    DOMPurify.removed = [];
    if (!window2 || !window2.document || window2.document.nodeType !== NODE_TYPE.document || !window2.Element) {
      DOMPurify.isSupported = false;
      return DOMPurify;
    }
    let document2 = window2.document;
    const originalDocument = document2;
    const currentScript = originalDocument.currentScript;
    const HTMLTemplateElement = window2.HTMLTemplateElement, Node = window2.Node, Element2 = window2.Element, NodeFilter = window2.NodeFilter, DOMParser = window2.DOMParser, MutationObserver = window2.MutationObserver, trustedTypes = window2.trustedTypes;
    const ElementPrototype = Element2.prototype;
    const remove = lookupGetter(ElementPrototype, "remove");
    const removeChild = lookupGetter(ElementPrototype, "removeChild");
    const removeAttributeNode = lookupGetter(ElementPrototype, "removeAttributeNode");
    const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
    const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
    const getParentNode = lookupGetter(ElementPrototype, "parentNode");
    const getShadowRoot = lookupGetter(ElementPrototype, "shadowRoot");
    const getAttributes = lookupGetter(ElementPrototype, "attributes");
    const getNodeType = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeType") : null;
    const getNodeName = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeName") : null;
    const getOwnerDocument = Node && Node.prototype ? lookupGetter(Node.prototype, "ownerDocument") : null;
    const _readNodeType = function _readNodeType2(node) {
      return getNodeType ? getNodeType(node) : node.nodeType;
    };
    const _readNodeName = function _readNodeName2(node) {
      return getNodeName ? getNodeName(node) : node.nodeName;
    };
    const getNamespaceURI = lookupAccessor(ElementPrototype, "namespaceURI");
    const _readNamespaceURI = function _readNamespaceURI2(element) {
      return getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;
    };
    const _readAttributes = function _readAttributes2(node) {
      return _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;
    };
    if (typeof HTMLTemplateElement === "function") {
      const template = document2.createElement("template");
      if (template.content && template.content.ownerDocument) document2 = template.content.ownerDocument;
    }
    let trustedTypesPolicy;
    let emptyHTML = "";
    let defaultTrustedTypesPolicy;
    let defaultTrustedTypesPolicyResolved = false;
    let IN_TRUSTED_TYPES_POLICY = 0;
    const _assertNotInTrustedTypesPolicy = function _assertNotInTrustedTypesPolicy2() {
      if (IN_TRUSTED_TYPES_POLICY > 0) throw typeErrorCreate('A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.');
    };
    const _createTrustedHTML = function _createTrustedHTML2(html3) {
      _assertNotInTrustedTypesPolicy();
      IN_TRUSTED_TYPES_POLICY++;
      try {
        return trustedTypesPolicy.createHTML(html3);
      } finally {
        IN_TRUSTED_TYPES_POLICY--;
      }
    };
    const _signOutput = function _signOutput2(html3) {
      return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html3) : html3;
    };
    const _createTrustedScriptURL = function _createTrustedScriptURL2(scriptUrl) {
      _assertNotInTrustedTypesPolicy();
      IN_TRUSTED_TYPES_POLICY++;
      try {
        return trustedTypesPolicy.createScriptURL(scriptUrl);
      } finally {
        IN_TRUSTED_TYPES_POLICY--;
      }
    };
    const _getDefaultTrustedTypesPolicy = function _getDefaultTrustedTypesPolicy2() {
      if (!defaultTrustedTypesPolicyResolved) {
        defaultTrustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
        defaultTrustedTypesPolicyResolved = true;
      }
      return defaultTrustedTypesPolicy;
    };
    const _document = document2, implementation = _document.implementation, createNodeIterator = _document.createNodeIterator, createDocumentFragment = _document.createDocumentFragment, getElementsByTagName = _document.getElementsByTagName;
    const importNode = originalDocument.importNode;
    let hooks = _createHooksMap();
    DOMPurify.isSupported = typeof entries === "function" && typeof getParentNode === "function" && implementation && implementation.createHTMLDocument !== void 0;
    const MUSTACHE_EXPR$1 = MUSTACHE_EXPR, ERB_EXPR$1 = ERB_EXPR, TMPLIT_EXPR$1 = TMPLIT_EXPR, DATA_ATTR$1 = DATA_ATTR, ARIA_ATTR$1 = ARIA_ATTR, IS_SCRIPT_OR_DATA$1 = IS_SCRIPT_OR_DATA, ATTR_WHITESPACE$1 = ATTR_WHITESPACE, CUSTOM_ELEMENT$1 = CUSTOM_ELEMENT;
    let IS_ALLOWED_URI$1 = IS_ALLOWED_URI;
    let ALLOWED_TAGS = null;
    const DEFAULT_ALLOWED_TAGS = addToSet({}, [
      ...html$1,
      ...svg$1,
      ...svgFilters,
      ...mathMl$1,
      ...text
    ]);
    let ALLOWED_ATTR = null;
    const DEFAULT_ALLOWED_ATTR = addToSet({}, [
      ...html,
      ...svg,
      ...mathMl,
      ...xml
    ]);
    let CUSTOM_ELEMENT_HANDLING = null;
    let FORBID_TAGS = null;
    let FORBID_ATTR = null;
    const EXTRA_ELEMENT_HANDLING = Object.seal(create(null, {
      tagCheck: {
        writable: true,
        configurable: false,
        enumerable: true,
        value: null
      },
      attributeCheck: {
        writable: true,
        configurable: false,
        enumerable: true,
        value: null
      }
    }));
    let ALLOW_ARIA_ATTR = true;
    let ALLOW_DATA_ATTR = true;
    let ALLOW_UNKNOWN_PROTOCOLS = false;
    let ALLOW_SELF_CLOSE_IN_ATTR = true;
    let SAFE_FOR_TEMPLATES = false;
    let SAFE_FOR_XML = true;
    let WHOLE_DOCUMENT = false;
    let SET_CONFIG = false;
    let SET_CONFIG_ALLOWED_TAGS = null;
    let SET_CONFIG_ALLOWED_ATTR = null;
    let FORCE_BODY = false;
    let RETURN_DOM = false;
    let RETURN_DOM_FRAGMENT = false;
    let RETURN_TRUSTED_TYPE = false;
    let SANITIZE_DOM = true;
    let SANITIZE_NAMED_PROPS = false;
    const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
    let KEEP_CONTENT = true;
    let IN_PLACE = false;
    let IN_PLACE_VISITED = null;
    let IN_PLACE_RETURNS = null;
    let USE_PROFILES = false;
    let FORBID_CONTENTS = null;
    const DEFAULT_FORBID_CONTENTS = addToSet({}, [
      "annotation-xml",
      "audio",
      "colgroup",
      "desc",
      "foreignobject",
      "head",
      "iframe",
      "math",
      "mi",
      "mn",
      "mo",
      "ms",
      "mtext",
      "noembed",
      "noframes",
      "noscript",
      "plaintext",
      "script",
      "selectedcontent",
      "style",
      "svg",
      "template",
      "thead",
      "title",
      "video",
      "xmp"
    ]);
    let DATA_URI_TAGS = null;
    const DEFAULT_DATA_URI_TAGS = addToSet({}, [
      "audio",
      "video",
      "img",
      "source",
      "image",
      "track"
    ]);
    let URI_SAFE_ATTRIBUTES = null;
    const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
      "alt",
      "class",
      "for",
      "id",
      "label",
      "name",
      "pattern",
      "placeholder",
      "role",
      "summary",
      "title",
      "value",
      "style",
      "xmlns"
    ]);
    const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
    const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
    const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
    let NAMESPACE = HTML_NAMESPACE;
    let IS_EMPTY_INPUT = false;
    let ALLOWED_NAMESPACES = null;
    const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [
      MATHML_NAMESPACE,
      SVG_NAMESPACE,
      HTML_NAMESPACE
    ], stringToString);
    const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(addToSet({}, [
      "mi",
      "mo",
      "mn",
      "ms",
      "mtext"
    ]));
    let MATHML_TEXT_INTEGRATION_POINTS = null;
    const DEFAULT_HTML_INTEGRATION_POINTS = freeze(addToSet({}, ["annotation-xml"]));
    let HTML_INTEGRATION_POINTS = null;
    const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));
    const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
      "title",
      "style",
      "font",
      "a",
      "script"
    ]);
    let PARSER_MEDIA_TYPE = null;
    const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
    const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
    let transformCaseFunc = null;
    let CONFIG = null;
    let ACTIVE_CONFIG = null;
    const formElement = document2.createElement("form");
    const isRegexOrFunction = function isRegexOrFunction2(testValue) {
      return testValue instanceof RegExp || testValue instanceof Function;
    };
    const _parseConfig = function _parseConfig2() {
      let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
      if (!cfg || typeof cfg !== "object") cfg = {};
      cfg = clone(cfg);
      PARSER_MEDIA_TYPE = SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
      transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
      ALLOWED_TAGS = _resolveSetOption(cfg, "ALLOWED_TAGS", DEFAULT_ALLOWED_TAGS, { transform: transformCaseFunc });
      ALLOWED_ATTR = _resolveSetOption(cfg, "ALLOWED_ATTR", DEFAULT_ALLOWED_ATTR, { transform: transformCaseFunc });
      ALLOWED_NAMESPACES = _resolveSetOption(cfg, "ALLOWED_NAMESPACES", DEFAULT_ALLOWED_NAMESPACES, { transform: stringToString });
      URI_SAFE_ATTRIBUTES = _resolveSetOption(cfg, "ADD_URI_SAFE_ATTR", DEFAULT_URI_SAFE_ATTRIBUTES, {
        transform: transformCaseFunc,
        base: DEFAULT_URI_SAFE_ATTRIBUTES
      });
      DATA_URI_TAGS = _resolveSetOption(cfg, "ADD_DATA_URI_TAGS", DEFAULT_DATA_URI_TAGS, {
        transform: transformCaseFunc,
        base: DEFAULT_DATA_URI_TAGS
      });
      FORBID_CONTENTS = _resolveSetOption(cfg, "FORBID_CONTENTS", DEFAULT_FORBID_CONTENTS, { transform: transformCaseFunc });
      FORBID_TAGS = _resolveSetOption(cfg, "FORBID_TAGS", create(null), { transform: transformCaseFunc });
      FORBID_ATTR = _resolveSetOption(cfg, "FORBID_ATTR", create(null), { transform: transformCaseFunc });
      USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === "object" ? clone(cfg.USE_PROFILES) : cfg.USE_PROFILES : false;
      ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
      ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
      ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
      ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
      SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
      SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
      WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
      RETURN_DOM = cfg.RETURN_DOM || false;
      RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
      RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
      FORCE_BODY = cfg.FORCE_BODY || false;
      SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
      SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
      KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
      IN_PLACE = cfg.IN_PLACE || false;
      IS_ALLOWED_URI$1 = isRegex(cfg.ALLOWED_URI_REGEXP) ? cfg.ALLOWED_URI_REGEXP : IS_ALLOWED_URI;
      NAMESPACE = typeof cfg.NAMESPACE === "string" ? cfg.NAMESPACE : HTML_NAMESPACE;
      MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(cfg, "MATHML_TEXT_INTEGRATION_POINTS", DEFAULT_MATHML_TEXT_INTEGRATION_POINTS);
      HTML_INTEGRATION_POINTS = _resolveObjectOption(cfg, "HTML_INTEGRATION_POINTS", DEFAULT_HTML_INTEGRATION_POINTS);
      const customElementHandling = _resolveObjectOption(cfg, "CUSTOM_ELEMENT_HANDLING", DEFAULT_CUSTOM_ELEMENT_HANDLING);
      CUSTOM_ELEMENT_HANDLING = create(null);
      if (objectHasOwnProperty(customElementHandling, "tagNameCheck") && isRegexOrFunction(customElementHandling.tagNameCheck)) CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
      if (objectHasOwnProperty(customElementHandling, "attributeNameCheck") && isRegexOrFunction(customElementHandling.attributeNameCheck)) CUSTOM_ELEMENT_HANDLING.attributeNameCheck = customElementHandling.attributeNameCheck;
      if (objectHasOwnProperty(customElementHandling, "allowCustomizedBuiltInElements") && typeof customElementHandling.allowCustomizedBuiltInElements === "boolean") CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = customElementHandling.allowCustomizedBuiltInElements;
      seal(CUSTOM_ELEMENT_HANDLING);
      if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
      if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;
      if (USE_PROFILES) {
        if ((objectHasOwnProperty(cfg, "ALLOWED_TAGS") || objectHasOwnProperty(cfg, "ALLOWED_ATTR")) && typeof console !== "undefined" && typeof console.warn === "function") console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.");
        ALLOWED_TAGS = addToSet({}, text);
        ALLOWED_ATTR = create(null);
        if (USE_PROFILES.html === true) {
          addToSet(ALLOWED_TAGS, html$1);
          addToSet(ALLOWED_ATTR, html);
        }
        if (USE_PROFILES.svg === true) {
          addToSet(ALLOWED_TAGS, svg$1);
          addToSet(ALLOWED_ATTR, svg);
          addToSet(ALLOWED_ATTR, xml);
        }
        if (USE_PROFILES.svgFilters === true) {
          addToSet(ALLOWED_TAGS, svgFilters);
          addToSet(ALLOWED_ATTR, svg);
          addToSet(ALLOWED_ATTR, xml);
        }
        if (USE_PROFILES.mathMl === true) {
          addToSet(ALLOWED_TAGS, mathMl$1);
          addToSet(ALLOWED_ATTR, mathMl);
          addToSet(ALLOWED_ATTR, xml);
        }
      }
      EXTRA_ELEMENT_HANDLING.tagCheck = null;
      EXTRA_ELEMENT_HANDLING.attributeCheck = null;
      if (objectHasOwnProperty(cfg, "ADD_TAGS")) {
        if (typeof cfg.ADD_TAGS === "function") EXTRA_ELEMENT_HANDLING.tagCheck = cfg.ADD_TAGS;
        else if (arrayIsArray(cfg.ADD_TAGS)) {
          if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
          addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
        }
      }
      if (objectHasOwnProperty(cfg, "ADD_ATTR")) {
        if (typeof cfg.ADD_ATTR === "function") EXTRA_ELEMENT_HANDLING.attributeCheck = cfg.ADD_ATTR;
        else if (arrayIsArray(cfg.ADD_ATTR)) {
          if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
          addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
        }
      }
      if (objectHasOwnProperty(cfg, "ADD_FORBID_CONTENTS") && arrayIsArray(cfg.ADD_FORBID_CONTENTS)) {
        if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
        addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
      }
      if (KEEP_CONTENT) ALLOWED_TAGS["#text"] = true;
      if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, [
        "html",
        "head",
        "body"
      ]);
      if (ALLOWED_TAGS.table) {
        ALLOWED_TAGS.tbody = true;
        delete FORBID_TAGS.tbody;
      }
      if (cfg.TRUSTED_TYPES_POLICY) {
        if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
        if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
        const previousTrustedTypesPolicy = trustedTypesPolicy;
        trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
        try {
          emptyHTML = _createTrustedHTML("");
        } catch (error) {
          trustedTypesPolicy = previousTrustedTypesPolicy;
          throw error;
        }
      } else if (cfg.TRUSTED_TYPES_POLICY === null) {
        trustedTypesPolicy = void 0;
        emptyHTML = "";
      } else {
        if (trustedTypesPolicy === void 0) trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
        if (trustedTypesPolicy && typeof emptyHTML === "string") emptyHTML = _createTrustedHTML("");
      }
      CONFIG = freeze(cfg);
    };
    const ALL_SVG_TAGS = addToSet({}, [
      ...svg$1,
      ...svgFilters,
      ...svgDisallowed
    ]);
    const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
    const _checkSvgNamespace = function _checkSvgNamespace2(tagName, parentNamespace, parentTagName) {
      if (parentNamespace === HTML_NAMESPACE) return tagName === "svg";
      if (parentNamespace === MATHML_NAMESPACE) return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
      return Boolean(ALL_SVG_TAGS[tagName]);
    };
    const _checkMathMlNamespace = function _checkMathMlNamespace2(tagName, parentNamespace, parentTagName) {
      if (parentNamespace === HTML_NAMESPACE) return tagName === "math";
      if (parentNamespace === SVG_NAMESPACE) return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
      return Boolean(ALL_MATHML_TAGS[tagName]);
    };
    const _checkHtmlNamespace = function _checkHtmlNamespace2(tagName, parentNamespace, parentTagName) {
      if (parentNamespace === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) return false;
      if (parentNamespace === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) return false;
      return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
    };
    const _checkValidNamespace = function _checkValidNamespace2(element) {
      const elementNamespace = _readNamespaceURI(element);
      const tagName = stringToLowerCase(_readNodeName(element));
      const parentNode = getParentNode(element);
      let parentNamespace = NAMESPACE;
      let parentTagName = "template";
      if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
        parentNamespace = _readNamespaceURI(parentNode);
        parentTagName = stringToLowerCase(_readNodeName(parentNode));
      }
      if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
      if (elementNamespace === SVG_NAMESPACE) return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
      if (elementNamespace === MATHML_NAMESPACE) return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
      if (elementNamespace === HTML_NAMESPACE) return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
      return PARSER_MEDIA_TYPE === "application/xhtml+xml";
    };
    const _forceRemove = function _forceRemove2(node) {
      arrayPush(DOMPurify.removed, { element: node });
      _unmarkVisited(node);
      try {
        getParentNode(node).removeChild(node);
      } catch (_) {
        remove(node);
        if (!getParentNode(node)) throw typeErrorCreate("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
      }
    };
    const _stripAttributeNode = function _stripAttributeNode2(element, attribute, name) {
      try {
        removeAttributeNode(element, attribute);
      } catch (_) {
        try {
          element.removeAttribute(name);
        } catch (_2) {
        }
      }
    };
    const _neutralizeRoot = function _neutralizeRoot2(root) {
      _neutralizeSubtree(root);
      const childNodes = getChildNodes(root);
      if (childNodes) arrayForEach(arraySlice(childNodes), (child) => {
        try {
          removeChild(root, child);
        } catch (_) {
        }
      });
      if (_readNodeType(root) === NODE_TYPE.element) _stripAttributes(root, false);
    };
    const _removeAttribute = function _removeAttribute2(name, element, attr) {
      if (!attr) try {
        attr = element.getAttributeNode(name);
      } catch (_) {
        attr = null;
      }
      arrayPush(DOMPurify.removed, {
        attribute: attr || null,
        from: element
      });
      if (attr) _stripAttributeNode(element, attr, name);
      else try {
        element.removeAttribute(name);
      } catch (_) {
      }
      if (name === "is") {
        if (RETURN_DOM || RETURN_DOM_FRAGMENT) try {
          _forceRemove(element);
        } catch (_) {
        }
        else try {
          element.setAttribute(name, "");
        } catch (_) {
        }
      }
    };
    const _stripAttributes = function _stripAttributes2(element, keepAllowed) {
      const attributes = getAttributes(element);
      if (!attributes) return;
      for (let i = attributes.length - 1; i >= 0; --i) {
        const attribute = attributes[i];
        const name = attribute && attribute.name;
        if (typeof name === "string" && !(keepAllowed && ALLOWED_ATTR[transformCaseFunc(name)])) _stripAttributeNode(element, attribute, name);
      }
    };
    const _walkTree = function _walkTree2(root, visit) {
      let intoShadow = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false;
      const stack = [root];
      while (stack.length > 0) {
        const node = stack.pop();
        if (visit(node) === false) continue;
        if (intoShadow && _readNodeType(node) === NODE_TYPE.element) {
          const shadowRoot = getShadowRoot(node);
          if (_isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
        }
        const childNodes = getChildNodes(node);
        if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push(childNodes[i]);
      }
    };
    const _neutralizeSubtree = function _neutralizeSubtree2(root) {
      _walkTree(root, (node) => {
        if (_readNodeType(node) === NODE_TYPE.element) _stripAttributes(node, true);
      });
    };
    const _collectLiveNodes = function _collectLiveNodes2(root) {
      const nodes = [];
      _walkTree(root, (node) => {
        nodes.push(node);
      }, true);
      return nodes;
    };
    const _observeMirrorTargets = function _observeMirrorTargets2(before) {
      let observer = null;
      if (!MutationObserver) return observer;
      arrayForEach(before, (node) => {
        if (_readNodeType(node) === NODE_TYPE.element && transformCaseFunc(_readNodeName(node)) === "selectedcontent") {
          observer = observer || new MutationObserver(() => void 0);
          observer.observe(node, { childList: true });
        }
      });
      return observer;
    };
    const _neutralizeMirrorCopies = function _neutralizeMirrorCopies2(observer) {
      arrayForEach(observer.takeRecords(), (record) => {
        arrayForEach(record.addedNodes, _neutralizeSubtree);
        arrayForEach(record.removedNodes, _neutralizeSubtree);
      });
      observer.disconnect();
    };
    const _neutralizeEscapedElements = function _neutralizeEscapedElements2(root, before) {
      const reachable = setCreate();
      arrayForEach(_collectLiveNodes(root), (node) => {
        if (_readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
      });
      arrayForEach(before, (node) => {
        if (_readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) _stripAttributes(node, true);
      });
    };
    const _neutralizeDiscarded = function _neutralizeDiscarded2(root, before) {
      let rootRemoved = false;
      arrayForEach(DOMPurify.removed, (entry) => {
        if (entry.element) {
          rootRemoved = rootRemoved || entry.element === root;
          _neutralizeSubtree(entry.element);
        }
      });
      _neutralizeEscapedElements(root, before);
      return rootRemoved;
    };
    const _failClosed = function _failClosed2(root, before) {
      _neutralizeRoot(root);
      _neutralizeDiscarded(root, before);
    };
    const MAX_UNVISITED_ROUNDS = 8;
    const _sanitizeUnvisitedNodes = function _sanitizeUnvisitedNodes2(root, before) {
      const visited = IN_PLACE_VISITED;
      let original = null;
      const getOriginal = () => {
        if (!original) {
          original = setCreate();
          arrayForEach(before, (beforeNode) => {
            setAdd(original, beforeNode);
          });
        }
        return original;
      };
      for (let round = 0; ; round++) {
        const live = _collectLiveNodes(root);
        const containers = [root];
        let pending = false;
        arrayForEach(live, (node) => {
          if (_readNodeType(node) === NODE_TYPE.documentFragment) arrayPush(containers, node);
          else if (!pending && !setHas(visited, node)) pending = setHas(getOriginal(), node);
        });
        if (!pending) return;
        if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
        arrayForEach(containers, (container, index) => {
          _sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
        });
      }
    };
    const _sanitizeUnvisitedIn = function _sanitizeUnvisitedIn2(container, inShadow, root, original) {
      const iterator = _createNodeIterator(container);
      let node;
      while (node = iterator.nextNode()) {
        if (!setHas(original, node) || setHas(IN_PLACE_VISITED, node)) continue;
        if (inShadow) _executeHooks(hooks.uponSanitizeShadowNode, node, null);
        _sanitizeNode(node, root);
      }
    };
    const _markVisited = function _markVisited2(node) {
      if (!IN_PLACE_VISITED) return;
      setAdd(IN_PLACE_VISITED, node);
      const returns = mapGet(IN_PLACE_RETURNS, node);
      if (returns === void 0) return;
      if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
      mapSet(IN_PLACE_RETURNS, node, returns + 1);
    };
    const _unmarkVisited = function _unmarkVisited2(node) {
      if (!IN_PLACE_VISITED) return;
      setDelete(IN_PLACE_VISITED, node);
      if (mapGet(IN_PLACE_RETURNS, node) === void 0) mapSet(IN_PLACE_RETURNS, node, 0);
    };
    const _isPatchLinkageAttribute = function _isPatchLinkageAttribute2(lcName, lcTag) {
      if (!SAFE_FOR_XML) return false;
      if (lcName === "patchsrc") return true;
      return lcName === "for" && lcTag !== "label" && lcTag !== "output";
    };
    const _neutralizePatchLinkage = function _neutralizePatchLinkage2(root) {
      if (!SAFE_FOR_XML) return;
      _walkTree(root, (node) => {
        const nodeType = _readNodeType(node);
        if (nodeType === NODE_TYPE.processingInstruction || nodeType === NODE_TYPE.comment && regExpTest(COMMENT_MARKUP_PROBE, node.data)) {
          try {
            remove(node);
          } catch (_) {
          }
          return false;
        }
        if (nodeType === NODE_TYPE.element) {
          const element = node;
          const lcTag = transformCaseFunc(_readNodeName(node));
          try {
            if (element.hasAttribute && element.hasAttribute("patchsrc")) element.removeAttribute("patchsrc");
            if (element.hasAttribute && element.hasAttribute("for") && _isPatchLinkageAttribute("for", lcTag)) element.removeAttribute("for");
          } catch (_) {
          }
        }
        return true;
      });
    };
    const _initDocument = function _initDocument2(dirty) {
      let doc = null;
      let leadingWhitespace = null;
      if (FORCE_BODY) dirty = "<remove></remove>" + dirty;
      else {
        const matches = stringMatch(dirty, LEADING_WHITESPACE);
        leadingWhitespace = matches && matches[0];
      }
      if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) dirty = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + dirty + "</body></html>";
      const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
      if (NAMESPACE === HTML_NAMESPACE) try {
        doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
      } catch (_) {
      }
      if (!doc || !doc.documentElement) {
        doc = implementation.createDocument(NAMESPACE, "template", null);
        try {
          doc.documentElement.innerHTML = IS_EMPTY_INPUT ? emptyHTML : dirtyPayload;
        } catch (_) {
        }
      }
      const body = doc.body || doc.documentElement;
      if (dirty && leadingWhitespace) body.insertBefore(document2.createTextNode(leadingWhitespace), body.childNodes[0] || null);
      if (NAMESPACE === HTML_NAMESPACE) return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
      return WHOLE_DOCUMENT ? doc.documentElement : body;
    };
    const _createNodeIterator = function _createNodeIterator2(root) {
      let characterDataOnly = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
      const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
      return createNodeIterator.call(doc || root, root, (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION, null);
    };
    const _stripTemplateExpressions = function _stripTemplateExpressions2(value) {
      value = stringReplace(value, MUSTACHE_EXPR$1, " ");
      value = stringReplace(value, ERB_EXPR$1, " ");
      value = stringReplace(value, TMPLIT_EXPR$1, " ");
      return value;
    };
    const _scrubTemplateExpressions2 = function _scrubTemplateExpressions(node) {
      var _node$querySelectorAl;
      _scrubOwnCharacterData(node);
      const templates = (_node$querySelectorAl = node.querySelectorAll) === null || _node$querySelectorAl === void 0 ? void 0 : _node$querySelectorAl.call(node, "template");
      if (templates) arrayForEach(templates, (tmpl) => {
        if (_isDocumentFragment(tmpl.content)) _scrubTemplateExpressions2(tmpl.content);
      });
    };
    const TABLE_STRUCTURE = "table,tbody,thead,tfoot,tr,colgroup";
    const TABLE_CONTENT = addToSet({}, [
      "caption",
      "colgroup",
      "col",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "td",
      "th",
      "style",
      "script",
      "template"
    ]);
    const _fosterTableContent = function _fosterTableContent2(root) {
      var _root$querySelectorAl;
      if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return;
      const structures = (_root$querySelectorAl = root.querySelectorAll) === null || _root$querySelectorAl === void 0 ? void 0 : _root$querySelectorAl.call(root, TABLE_STRUCTURE);
      if (!structures || structures.length === 0) return;
      arrayForEach(structures, (structure) => {
        arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
          const nodeType = _readNodeType(child);
          if (!(nodeType === NODE_TYPE.text ? regExpTest(NON_WHITESPACE, child.data) : nodeType === NODE_TYPE.element && !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))])) return;
          let table = structure;
          while (table && stringToLowerCase(_readNodeName(table)) !== "table") table = table === root ? null : getParentNode(table);
          const tableParent = table && table !== root ? getParentNode(table) : null;
          if (tableParent) try {
            tableParent.insertBefore(child, table);
          } catch (_) {
          }
        });
      });
    };
    const _scrubOwnCharacterData = function _scrubOwnCharacterData2(node) {
      _fosterTableContent(node);
      node.normalize();
      const walker = _createNodeIterator(node, true);
      let previousText = null;
      let currentNode = walker.nextNode();
      while (currentNode) {
        let data = currentNode.data;
        if (regExpTest(NUL, data)) {
          data = stringReplace(data, NUL, "");
          currentNode.data = data;
        }
        if (regExpTest(TMPL_MARKER, data)) {
          data = _stripTemplateExpressions(data);
          currentNode.data = data;
        }
        if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
          if (previousText) {
            const tail = previousText.data;
            const boundary = tail[tail.length - 1] + data[0];
            if (regExpTest(TMPL_MARKER, boundary)) previousText.data = _stripTemplateExpressions(tail + data[0]);
          }
          previousText = currentNode;
        }
        currentNode = walker.nextNode();
      }
    };
    const _isClobbered = function _isClobbered2(element) {
      const realTagName = getNodeName ? getNodeName(element) : null;
      if (typeof realTagName !== "string") return false;
      if (transformCaseFunc(realTagName) !== "form") return false;
      return typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || element.attributes !== getAttributes(element) || typeof element.removeAttribute !== "function" || typeof element.removeAttributeNode !== "function" || typeof element.getAttributeNode !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function" || element.nodeType !== getNodeType(element) || element.childNodes !== getChildNodes(element);
    };
    const _nodeTypeOf = function _nodeTypeOf2(value) {
      if (!getNodeType || typeof value !== "object" || value === null) return null;
      try {
        const nodeType = getNodeType(value);
        return typeof nodeType === "number" ? nodeType : null;
      } catch (_) {
        return null;
      }
    };
    const _isDocumentFragment = function _isDocumentFragment2(value) {
      return _nodeTypeOf(value) === NODE_TYPE.documentFragment;
    };
    const _isNode = function _isNode2(value) {
      return _nodeTypeOf(value) !== null;
    };
    function _executeHooks(hooks2, currentNode, data) {
      if (hooks2.length === 0) return;
      arrayForEach(hooks2, (hook) => {
        hook.call(DOMPurify, currentNode, data, CONFIG);
      });
    }
    const _isMalformedElement = function _isMalformedElement2(currentNode, tagName) {
      const isVoid = Boolean(VOID_ELEMENTS[tagName]);
      const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
      if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
      if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
      if (isVoid) return currentNode.hasChildNodes();
      if (_isNode(currentNode.firstElementChild)) return true;
      return literal && typeof currentNode.textContent === "string" && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent);
    };
    const _isUnsafeNode = function _isUnsafeNode2(currentNode, tagName, nodeType, root) {
      if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && !(tagName === "body" && getParentNode(currentNode) === root) && currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.innerHTML)) return true;
      if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && _isMalformedElement(currentNode, tagName)) return true;
      if (nodeType === NODE_TYPE.processingInstruction) return true;
      if (SAFE_FOR_XML && nodeType === NODE_TYPE.comment && regExpTest(COMMENT_UNSAFE, currentNode.data)) return true;
      return false;
    };
    const _matchesNameCheck = function _matchesNameCheck2(check, name) {
      if (check instanceof RegExp) return regExpTest(check, name);
      if (check instanceof Function) {
        for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
        return Boolean(check(name, ...args));
      }
      return false;
    };
    const _sanitizeDisallowedNode = function _sanitizeDisallowedNode2(currentNode, tagName, root) {
      if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) return false;
      if (KEEP_CONTENT && !FORBID_CONTENTS[tagName] && !FORBID_CONTENTS[stringToLowerCase(tagName)]) {
        const parentNode = getParentNode(currentNode);
        const childNodes = getChildNodes(currentNode);
        if (childNodes && parentNode && currentNode !== root) {
          const childCount = childNodes.length;
          for (let i = childCount - 1; i >= 0; --i) parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
        }
      }
      _forceRemove(currentNode);
      return true;
    };
    const _forkSharedAllowlist = function _forkSharedAllowlist2(hookList, set, defaultSet, setConfigSet) {
      if (hookList.length === 0) return set;
      return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
    };
    const _handleHookDetachedNode = function _handleHookDetachedNode2(currentNode, root) {
      if (currentNode === root || getParentNode(currentNode) !== null) return false;
      if (IN_PLACE) _neutralizeSubtree(currentNode);
      _unmarkVisited(currentNode);
      return true;
    };
    const _sanitizeElements = function _sanitizeElements2(currentNode, root) {
      _markVisited(currentNode);
      _executeHooks(hooks.beforeSanitizeElements, currentNode, null);
      if (_handleHookDetachedNode(currentNode, root)) return true;
      if (_isClobbered(currentNode)) {
        _forceRemove(currentNode);
        return true;
      }
      const tagName = transformCaseFunc(_readNodeName(currentNode));
      const nodeType = _readNodeType(currentNode);
      ALLOWED_TAGS = _forkSharedAllowlist(hooks.uponSanitizeElement, ALLOWED_TAGS, DEFAULT_ALLOWED_TAGS, SET_CONFIG_ALLOWED_TAGS);
      _executeHooks(hooks.uponSanitizeElement, currentNode, {
        tagName,
        allowedTags: ALLOWED_TAGS
      });
      if (_handleHookDetachedNode(currentNode, root)) return true;
      if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
        _forceRemove(currentNode);
        return true;
      }
      if ((FORBID_TAGS[tagName] || !(EXTRA_ELEMENT_HANDLING.tagCheck instanceof Function && EXTRA_ELEMENT_HANDLING.tagCheck(tagName)) && !ALLOWED_TAGS[tagName]) && _sanitizeDisallowedNode(currentNode, tagName, root)) return true;
      if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
        _forceRemove(currentNode);
        return true;
      }
      if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(FALLBACK_TAG_CLOSE, currentNode.innerHTML)) {
        _forceRemove(currentNode);
        return true;
      }
      if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
        const text2 = currentNode.textContent;
        const content = _stripTemplateExpressions(text2);
        if (text2 !== content) {
          arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
          currentNode.textContent = content;
        }
      }
      _executeHooks(hooks.afterSanitizeElements, currentNode, null);
      return _handleHookDetachedNode(currentNode, root);
    };
    const _isValidAttribute = function _isValidAttribute2(lcTag, lcName, value) {
      if (FORBID_ATTR[lcName]) return false;
      if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
      if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document2 || value in formElement)) return false;
      const nameIsPermitted = ALLOWED_ATTR[lcName] || EXTRA_ELEMENT_HANDLING.attributeCheck instanceof Function && EXTRA_ELEMENT_HANDLING.attributeCheck(lcName, lcTag);
      if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR$1, lcName)) return true;
      if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR$1, lcName)) return true;
      if (!nameIsPermitted) return _isBasicCustomElement(lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName, lcTag) || lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value);
      if (URI_SAFE_ATTRIBUTES[lcName]) return true;
      const compactValue = stringReplace(value, ATTR_WHITESPACE$1, "");
      if (regExpTest(IS_ALLOWED_URI$1, compactValue)) return true;
      if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) return true;
      if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA$1, compactValue)) return true;
      return !value;
    };
    const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
      "annotation-xml",
      "color-profile",
      "font-face",
      "font-face-format",
      "font-face-name",
      "font-face-src",
      "font-face-uri",
      "missing-glyph"
    ]);
    const _isBasicCustomElement = function _isBasicCustomElement2(tagName) {
      return !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] && regExpTest(CUSTOM_ELEMENT$1, tagName);
    };
    const _applyTrustedTypesToAttribute = function _applyTrustedTypesToAttribute2(lcTag, lcName, namespaceURI, value) {
      if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function" && !namespaceURI) switch (trustedTypes.getAttributeType(lcTag, lcName)) {
        case "TrustedHTML":
          return _createTrustedHTML(value);
        case "TrustedScriptURL":
          return _createTrustedScriptURL(value);
      }
      return value;
    };
    const _setAttributeValue = function _setAttributeValue2(currentNode, name, namespaceURI, value) {
      try {
        if (namespaceURI) currentNode.setAttributeNS(namespaceURI, name, value);
        else currentNode.setAttribute(name, value);
        if (_isClobbered(currentNode)) {
          _forceRemove(currentNode);
          return false;
        }
        return true;
      } catch (_) {
        _removeAttribute(name, currentNode);
        return false;
      }
    };
    const _isUnsafeAttributeValue = function _isUnsafeAttributeValue2(name, value) {
      if (SAFE_FOR_XML && regExpTest(ATTR_VALUE_BREAKOUT, value)) return true;
      return stringToLowerCase(name) === "attributename" && stringIndexOf(value, "href") !== -1;
    };
    const _sanitizeAttributes = function _sanitizeAttributes2(currentNode, root) {
      _executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
      if (_handleHookDetachedNode(currentNode, root)) return;
      const attributes = _readAttributes(currentNode);
      if (!attributes || _isClobbered(currentNode)) return;
      ALLOWED_ATTR = _forkSharedAllowlist(hooks.uponSanitizeAttribute, ALLOWED_ATTR, DEFAULT_ALLOWED_ATTR, SET_CONFIG_ALLOWED_ATTR);
      const hookEvent = {
        attrName: "",
        attrValue: "",
        keepAttr: true,
        allowedAttributes: ALLOWED_ATTR,
        forceKeepAttr: void 0
      };
      let l = attributes.length;
      const lcTag = transformCaseFunc(_readNodeName(currentNode));
      while (l--) {
        const attr = attributes[l];
        if (!attr) continue;
        const name = attr.name, namespaceURI = attr.namespaceURI, attrValue = attr.value;
        const lcName = transformCaseFunc(name);
        const initValue = attrValue;
        let value = name === "value" ? initValue : stringTrim(initValue);
        let recreatedNamedProp = false;
        hookEvent.attrName = lcName;
        hookEvent.attrValue = value;
        hookEvent.keepAttr = true;
        hookEvent.forceKeepAttr = void 0;
        _executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
        value = hookEvent.attrValue;
        if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name") && stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0) {
          _removeAttribute(name, currentNode, attr);
          value = SANITIZE_NAMED_PROPS_PREFIX + value;
          recreatedNamedProp = true;
        }
        if (_isUnsafeAttributeValue(name, value)) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        if (hookEvent.forceKeepAttr) continue;
        if (!hookEvent.keepAttr) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value)) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        if (SAFE_FOR_TEMPLATES) value = _stripTemplateExpressions(value);
        if (!_isValidAttribute(lcTag, lcName, value)) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
        if (value !== initValue) {
          if (_setAttributeValue(currentNode, name, namespaceURI, value) && recreatedNamedProp) arrayPop(DOMPurify.removed);
        }
      }
      _executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
      _handleHookDetachedNode(currentNode, root);
    };
    const _sanitizeNode = function _sanitizeNode2(node, root) {
      _sanitizeElements(node, root);
      _sanitizeAttributes(node, root);
      if (_isDocumentFragment(node.content)) _sanitizeShadowDOM2(node.content);
    };
    const _sanitizeShadowDOM2 = function _sanitizeShadowDOM(fragment) {
      let shadowNode = null;
      const shadowIterator = _createNodeIterator(fragment);
      _executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
      while (shadowNode = shadowIterator.nextNode()) {
        _executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
        _sanitizeNode(shadowNode, fragment);
        if (_readNodeType(shadowNode) === NODE_TYPE.element) {
          const innerSr = getShadowRoot(shadowNode);
          if (_isDocumentFragment(innerSr)) {
            _sanitizeAttachedShadowRoots(innerSr);
            _sanitizeShadowDOM2(innerSr);
          }
        }
      }
      if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
      _executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
    };
    const _sanitizeAttachedShadowRoots = function _sanitizeAttachedShadowRoots2(root) {
      const stack = [{
        node: root,
        shadow: null
      }];
      while (stack.length > 0) {
        const item = stack.pop();
        if (item.shadow) {
          _sanitizeShadowDOM2(item.shadow);
          continue;
        }
        const node = item.node;
        const isElement = _readNodeType(node) === NODE_TYPE.element;
        const childNodes = getChildNodes(node);
        if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push({
          node: childNodes[i],
          shadow: null
        });
        if (isElement) {
          const rootName = getNodeName ? getNodeName(node) : null;
          if (typeof rootName === "string" && transformCaseFunc(rootName) === "template") {
            const content = node.content;
            if (_isDocumentFragment(content)) stack.push({
              node: content,
              shadow: null
            });
          }
        }
        if (isElement) {
          const sr = getShadowRoot(node);
          if (_isDocumentFragment(sr)) stack.push({
            node: null,
            shadow: sr
          }, {
            node: sr,
            shadow: null
          });
        }
      }
    };
    const _sanitize = function _sanitize2(dirty) {
      let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
      let body = null;
      let importedNode = null;
      let currentNode = null;
      let returnNode = null;
      IS_EMPTY_INPUT = !dirty;
      if (IS_EMPTY_INPUT) dirty = "<!-->";
      if (typeof dirty !== "string" && !_isNode(dirty)) {
        dirty = stringifyValue(dirty);
        if (typeof dirty !== "string") throw typeErrorCreate("dirty is not a string, aborting");
      }
      if (!DOMPurify.isSupported) return dirty;
      if (SET_CONFIG) {
        ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
        ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
      } else _parseConfig(cfg);
      ACTIVE_CONFIG = CONFIG;
      DOMPurify.removed = [];
      const inPlace = IN_PLACE && typeof dirty !== "string" && _isNode(dirty);
      let inPlaceNodes = [];
      const outerVisited = IN_PLACE_VISITED;
      const outerReturns = IN_PLACE_RETURNS;
      if (inPlace) {
        _neutralizePatchLinkage(dirty);
        inPlaceNodes = _collectLiveNodes(dirty);
        const nn = _readNodeName(dirty);
        if (typeof nn === "string") {
          const tagName = transformCaseFunc(nn);
          if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
            _failClosed(dirty, inPlaceNodes);
            throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
          }
        }
        if (_isClobbered(dirty)) {
          _failClosed(dirty, inPlaceNodes);
          throw typeErrorCreate("root node is clobbered and cannot be sanitized in-place");
        }
        IN_PLACE_VISITED = setCreate();
        IN_PLACE_RETURNS = mapCreate();
      } else if (_isNode(dirty)) {
        body = _initDocument("<!---->");
        const scratchDocument = body.ownerDocument;
        importedNode = scratchDocument.importNode(dirty, true);
        const isHtmlElement = importedNode.nodeType === NODE_TYPE.element && _readNamespaceURI(importedNode) === HTML_NAMESPACE;
        if (isHtmlElement && scratchDocument.body && importedNode.nodeName === "BODY") {
          scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
          body = importedNode;
        } else if (isHtmlElement && importedNode.nodeName === "HTML") {
          scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
          body = importedNode;
        } else body.appendChild(importedNode);
        _sanitizeAttachedShadowRoots(body);
      } else {
        if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && dirty.indexOf("<") === -1) return _signOutput(dirty);
        body = _initDocument(dirty);
        if (!body) return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
      }
      if (body && FORCE_BODY) _forceRemove(body.firstChild);
      const walkRoot = inPlace ? dirty : body;
      let mirrorObserver = null;
      try {
        if (inPlace) {
          mirrorObserver = _observeMirrorTargets(inPlaceNodes);
          _sanitizeAttachedShadowRoots(dirty);
        }
        const nodeIterator = _createNodeIterator(walkRoot);
        while (currentNode = nodeIterator.nextNode()) _sanitizeNode(currentNode, walkRoot);
        if (inPlace) _sanitizeUnvisitedNodes(dirty, inPlaceNodes);
      } catch (error) {
        if (inPlace) _failClosed(dirty, inPlaceNodes);
        throw error;
      } finally {
        if (mirrorObserver) _neutralizeMirrorCopies(mirrorObserver);
        IN_PLACE_VISITED = outerVisited;
        IN_PLACE_RETURNS = outerReturns;
      }
      if (inPlace) {
        if (_neutralizeDiscarded(dirty, inPlaceNodes)) throw typeErrorCreate("a node selected for removal could not be safely returned; refusing to sanitize in place");
        if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(dirty);
        return dirty;
      }
      if (RETURN_DOM) {
        if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(body);
        if (RETURN_DOM_FRAGMENT) {
          returnNode = createDocumentFragment.call(body.ownerDocument);
          while (body.firstChild) returnNode.appendChild(body.firstChild);
        } else returnNode = body;
        if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) returnNode = importNode.call(originalDocument, returnNode, true);
        return returnNode;
      }
      if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);
      let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
      if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
      return _signOutput(serializedHTML);
    };
    DOMPurify.sanitize = function(dirty) {
      let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
      const outerConfig = ACTIVE_CONFIG;
      const outerTags = ALLOWED_TAGS;
      const outerAttr = ALLOWED_ATTR;
      const outerRemoved = DOMPurify.removed;
      ACTIVE_CONFIG = null;
      try {
        return _sanitize(dirty, cfg);
      } finally {
        ACTIVE_CONFIG = outerConfig;
        if (outerConfig) {
          if (!SET_CONFIG) _parseConfig(outerConfig);
          ALLOWED_TAGS = outerTags;
          ALLOWED_ATTR = outerAttr;
          DOMPurify.removed = outerRemoved;
        }
      }
    };
    DOMPurify.setConfig = function() {
      let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
      _parseConfig(cfg);
      SET_CONFIG = true;
      SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
      SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
    };
    DOMPurify.clearConfig = function() {
      CONFIG = null;
      SET_CONFIG = false;
      SET_CONFIG_ALLOWED_TAGS = null;
      SET_CONFIG_ALLOWED_ATTR = null;
      trustedTypesPolicy = defaultTrustedTypesPolicy;
      emptyHTML = "";
    };
    DOMPurify.isValidAttribute = function(tag2, attr, value) {
      if (!CONFIG) _parseConfig({});
      const lcTag = transformCaseFunc(tag2);
      const lcName = transformCaseFunc(attr);
      if (typeof value === "string" && (_isUnsafeAttributeValue(attr, value) || !ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value))) return false;
      return _isValidAttribute(lcTag, lcName, value);
    };
    DOMPurify.addHook = function(entryPoint, hookFunction) {
      if (typeof hookFunction !== "function") return;
      if (!objectHasOwnProperty(hooks, entryPoint)) return;
      arrayPush(hooks[entryPoint], hookFunction);
    };
    DOMPurify.removeHook = function(entryPoint, hookFunction) {
      if (!objectHasOwnProperty(hooks, entryPoint)) return;
      if (hookFunction !== void 0) {
        const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
        return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
      }
      return arrayPop(hooks[entryPoint]);
    };
    DOMPurify.removeHooks = function(entryPoint) {
      if (!objectHasOwnProperty(hooks, entryPoint)) return;
      hooks[entryPoint] = [];
    };
    DOMPurify.removeAllHooks = function() {
      hooks = _createHooksMap();
    };
    return DOMPurify;
  }
  var purify_default = createDOMPurify();

  // src/core/dom.ts
  var $ = (s, el = document) => el.querySelector(s);
  var $$ = (s, el = document) => [...el.querySelectorAll(s)];
  var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor(sec % 3600 / 60);
    const s = sec % 60;
    const p = (n) => String(n).padStart(2, "0");
    return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
  }
  function parseTs(str) {
    const parts = str.split(":").map(Number);
    if (parts.some(isNaN)) return null;
    return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
  }
  var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c);
  var cssEsc = (s) => window.CSS && CSS.escape ? CSS.escape(String(s ?? "")) : String(s ?? "").replace(/["\\]/g, "\\$&");
  var clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  var mb = (n) => n >= 1024 ** 3 ? (n / 1024 ** 3).toFixed(1) + " GB" : (n / 1024 ** 2).toFixed(0) + " MB";
  var PURIFY_CONFIG = {
    USE_PROFILES: { html: true },
    ADD_TAGS: ["figure", "figcaption", "mark", "details", "summary", "kbd", "output", "input", "svg", "path", "circle", "rect", "line", "ellipse"],
    ADD_ATTR: [
      "target",
      "rel",
      "hidden",
      "disabled",
      "checked",
      "selected",
      "open",
      "tabindex",
      "contenteditable",
      "spellcheck",
      "draggable",
      "start",
      "rows",
      "min",
      "max",
      "step",
      "type",
      "value",
      "placeholder",
      "title",
      "alt",
      "src",
      "href",
      "viewBox",
      "d",
      "cx",
      "cy",
      "r",
      "rx",
      "ry",
      "x",
      "y",
      "x1",
      "y1",
      "x2",
      "y2",
      "width",
      "height",
      "fill",
      "stroke",
      "stroke-width",
      "stroke-linecap",
      "stroke-linejoin",
      "data-t",
      "data-p",
      "data-l",
      "data-pn",
      "data-reg",
      "data-ft",
      "data-sk",
      "data-key",
      "data-i",
      "data-ph",
      "data-act",
      "data-doubt",
      "data-open",
      "data-drag",
      "data-parent",
      "data-fname",
      "data-num",
      "data-folder",
      "data-more",
      "data-task",
      "data-tid",
      "data-ver",
      "data-st",
      "data-sf",
      "data-se",
      "data-ss",
      "data-h",
      "data-m",
      "data-s",
      "data-k",
      "data-v",
      "data-c",
      "data-f",
      "data-mid",
      "data-cid",
      "data-rm-sid",
      "data-bg-pct",
      "data-bg-open",
      "data-bg-stop",
      "data-bg-resume",
      "data-bg-pause",
      "data-bg-all",
      "data-bg-clear",
      "data-db-revive",
      "data-db-del",
      "data-area-value",
      "data-area-text",
      "data-tool",
      "data-menu",
      "data-export",
      "data-sec",
      "data-cite-jump",
      "data-fav-msg",
      "data-cite-edit",
      "data-del-msg",
      "data-round",
      "data-topic",
      "data-topic-id"
    ],
    FORBID_TAGS: ["script", "iframe", "object", "embed", "style"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur"],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|file):|data:image\/(?:png|jpe?g|gif|webp|bmp);|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
    ALLOW_DATA_ATTR: true
  };
  function sanitizeHtml(html3) {
    return String(purify_default.sanitize(html3, PURIFY_CONFIG));
  }
  function safeSetHtml(el, html3) {
    if (!el) return;
    el.innerHTML = sanitizeHtml(html3);
  }

  // src/core/api.ts
  async function rawApi(name, body = {}) {
    const bridge11 = window.pywebview && window.pywebview.api;
    if (!bridge11) throw new Error("请从「猛人学习」程序里打开这个界面");
    let d;
    try {
      d = await bridge11.call(name, body);
    } catch (e) {
      throw new Error("后台出错：" + (e?.message || e));
    }
    if (!d || !d.ok) throw new Error(d && d.error || "出错了");
    return d;
  }
  async function api(name, body = {}) {
    const fn = window.api;
    if (typeof fn === "function" && fn !== api && fn !== rawApi) {
      return await fn(name, body);
    }
    return await rawApi(name, body);
  }
  function bridgeReady() {
    const w = window;
    if (w.pywebview && w.pywebview.api && w.pywebview.api.call) return Promise.resolve();
    return new Promise((r) => window.addEventListener("pywebviewready", () => r(), { once: true }));
  }
  function logToFile(level, message) {
    try {
      const w = window;
      if (w.pywebview && w.pywebview.api) {
        w.pywebview.api.call("log", { level, message });
      }
    } catch (_) {
    }
  }

  // src/components/contextMenu.ts
  function mountMenuTopLayer(m) {
    const anyEl = m;
    if (typeof anyEl.showPopover === "function") {
      if (!m.hasAttribute("popover")) m.setAttribute("popover", "manual");
      try {
        if (m.matches(":popover-open")) anyEl.hidePopover();
        anyEl.showPopover();
        return;
      } catch (_) {
      }
    }
    const dlgs = document.querySelectorAll("dialog[open]");
    const target = dlgs.length ? dlgs[dlgs.length - 1] : document.body;
    if (m.parentElement !== target) {
      target.appendChild(m);
      if (target instanceof HTMLDialogElement) {
        target.addEventListener("close", () => {
          if (m.parentElement === target) {
            hideCtx();
            document.body.appendChild(m);
          }
        }, { once: true });
      }
    }
  }
  function hideCtx() {
    const m = $("#ctxMenu");
    if (!m) return;
    m.hidden = true;
    const anyEl = m;
    if (typeof anyEl.hidePopover === "function") {
      try {
        if (m.matches(":popover-open")) anyEl.hidePopover();
      } catch (_) {
      }
    }
  }
  function showCtx(x, y, html3, bindings) {
    const m = $("#ctxMenu");
    if (!m) return;
    safeSetHtml(m, html3);
    m.hidden = false;
    mountMenuTopLayer(m);
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 8)) + "px";
    m.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 8)) + "px";
    if (bindings) bindings(m);
  }

  // src/core/events.ts
  var listeners = /* @__PURE__ */ new Map();
  var lastPushAt = 0;
  function onEvent(topic, fn) {
    let set = listeners.get(topic);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      listeners.set(topic, set);
    }
    set.add(fn);
    return () => {
      set?.delete(fn);
    };
  }
  function emitLocal(ev) {
    if (!ev || !ev.topic) return;
    lastPushAt = Date.now();
    const set = listeners.get(ev.topic);
    if (set) {
      for (const fn of [...set]) {
        try {
          fn(ev.data || {}, ev);
        } catch (e) {
          console.error("[events]", ev.topic, e);
        }
      }
    }
    const anySet = listeners.get("*");
    if (anySet) {
      for (const fn of [...anySet]) {
        try {
          fn(ev.data || {}, ev);
        } catch (e) {
          console.error("[events:*]", ev.topic, e);
        }
      }
    }
  }
  function hasRecentPush(withinMs = 2500) {
    return lastPushAt > 0 && Date.now() - lastPushAt < withinMs;
  }
  function installEventBridge() {
    window.__mrEmit = (ev) => {
      emitLocal(ev);
    };
  }

  // node_modules/marked/lib/marked.esm.js
  function _getDefaults() {
    return {
      async: false,
      breaks: false,
      extensions: null,
      gfm: true,
      hooks: null,
      pedantic: false,
      renderer: null,
      silent: false,
      tokenizer: null,
      walkTokens: null
    };
  }
  var _defaults = _getDefaults();
  function changeDefaults(newDefaults) {
    _defaults = newDefaults;
  }
  var noopTest = { exec: () => null };
  function edit(regex, opt = "") {
    let source = typeof regex === "string" ? regex : regex.source;
    const obj = {
      replace: (name, val) => {
        let valSource = typeof val === "string" ? val : val.source;
        valSource = valSource.replace(other.caret, "$1");
        source = source.replace(name, valSource);
        return obj;
      },
      getRegex: () => {
        return new RegExp(source, opt);
      }
    };
    return obj;
  }
  var other = {
    codeRemoveIndent: /^(?: {1,4}| {0,3}\t)/gm,
    outputLinkReplace: /\\([\[\]])/g,
    indentCodeCompensation: /^(\s+)(?:```)/,
    beginningSpace: /^\s+/,
    endingHash: /#$/,
    startingSpaceChar: /^ /,
    endingSpaceChar: / $/,
    nonSpaceChar: /[^ ]/,
    newLineCharGlobal: /\n/g,
    tabCharGlobal: /\t/g,
    multipleSpaceGlobal: /\s+/g,
    blankLine: /^[ \t]*$/,
    doubleBlankLine: /\n[ \t]*\n[ \t]*$/,
    blockquoteStart: /^ {0,3}>/,
    blockquoteSetextReplace: /\n {0,3}((?:=+|-+) *)(?=\n|$)/g,
    blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm,
    listReplaceTabs: /^\t+/,
    listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g,
    listIsTask: /^\[[ xX]\] /,
    listReplaceTask: /^\[[ xX]\] +/,
    anyLine: /\n.*\n/,
    hrefBrackets: /^<(.*)>$/,
    tableDelimiter: /[:|]/,
    tableAlignChars: /^\||\| *$/g,
    tableRowBlankLine: /\n[ \t]*$/,
    tableAlignRight: /^ *-+: *$/,
    tableAlignCenter: /^ *:-+: *$/,
    tableAlignLeft: /^ *:-+ *$/,
    startATag: /^<a /i,
    endATag: /^<\/a>/i,
    startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i,
    endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i,
    startAngleBracket: /^</,
    endAngleBracket: />$/,
    pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/,
    unicodeAlphaNumeric: /[\p{L}\p{N}]/u,
    escapeTest: /[&<>"']/,
    escapeReplace: /[&<>"']/g,
    escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,
    escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,
    unescapeTest: /&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,
    caret: /(^|[^\[])\^/g,
    percentDecode: /%25/g,
    findPipe: /\|/g,
    splitPipe: / \|/,
    slashPipe: /\\\|/g,
    carriageReturn: /\r\n|\r/g,
    spaceLine: /^ +$/gm,
    notSpaceStart: /^\S*/,
    endingNewline: /\n$/,
    listItemRegex: (bull) => new RegExp(`^( {0,3}${bull})((?:[	 ][^\\n]*)?(?:\\n|$))`),
    nextBulletRegex: (indent) => new RegExp(`^ {0,${Math.min(3, indent - 1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),
    hrRegex: (indent) => new RegExp(`^ {0,${Math.min(3, indent - 1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),
    fencesBeginRegex: (indent) => new RegExp(`^ {0,${Math.min(3, indent - 1)}}(?:\`\`\`|~~~)`),
    headingBeginRegex: (indent) => new RegExp(`^ {0,${Math.min(3, indent - 1)}}#`),
    htmlBeginRegex: (indent) => new RegExp(`^ {0,${Math.min(3, indent - 1)}}<(?:[a-z].*>|!--)`, "i")
  };
  var newline = /^(?:[ \t]*(?:\n|$))+/;
  var blockCode = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
  var fences = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/;
  var hr = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
  var heading = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/;
  var bullet = /(?:[*+-]|\d{1,9}[.)])/;
  var lheadingCore = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/;
  var lheading = edit(lheadingCore).replace(/bull/g, bullet).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/\|table/g, "").getRegex();
  var lheadingGfm = edit(lheadingCore).replace(/bull/g, bullet).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex();
  var _paragraph = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/;
  var blockText = /^[^\n]+/;
  var _blockLabel = /(?!\s*\])(?:\\.|[^\[\]\\])+/;
  var def = edit(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", _blockLabel).replace("title", /(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex();
  var list = edit(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g, bullet).getRegex();
  var _tag = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
  var _comment = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
  var html2 = edit(
    "^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))",
    "i"
  ).replace("comment", _comment).replace("tag", _tag).replace("attribute", / +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex();
  var paragraph = edit(_paragraph).replace("hr", hr).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", _tag).getRegex();
  var blockquote = edit(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph", paragraph).getRegex();
  var blockNormal = {
    blockquote,
    code: blockCode,
    def,
    fences,
    heading,
    hr,
    html: html2,
    lheading,
    list,
    newline,
    paragraph,
    table: noopTest,
    text: blockText
  };
  var gfmTable = edit(
    "^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)"
  ).replace("hr", hr).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", _tag).getRegex();
  var blockGfm = {
    ...blockNormal,
    lheading: lheadingGfm,
    table: gfmTable,
    paragraph: edit(_paragraph).replace("hr", hr).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", gfmTable).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", _tag).getRegex()
  };
  var blockPedantic = {
    ...blockNormal,
    html: edit(
      `^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`
    ).replace("comment", _comment).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),
    def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,
    heading: /^(#{1,6})(.*)(?:\n+|$)/,
    fences: noopTest,
    // fences not supported
    lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,
    paragraph: edit(_paragraph).replace("hr", hr).replace("heading", " *#{1,6} *[^\n]").replace("lheading", lheading).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").getRegex()
  };
  var escape = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
  var inlineCode = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
  var br = /^( {2,}|\\)\n(?!\s*$)/;
  var inlineText = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
  var _punctuation = /[\p{P}\p{S}]/u;
  var _punctuationOrSpace = /[\s\p{P}\p{S}]/u;
  var _notPunctuationOrSpace = /[^\s\p{P}\p{S}]/u;
  var punctuation = edit(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, _punctuationOrSpace).getRegex();
  var _punctuationGfmStrongEm = /(?!~)[\p{P}\p{S}]/u;
  var _punctuationOrSpaceGfmStrongEm = /(?!~)[\s\p{P}\p{S}]/u;
  var _notPunctuationOrSpaceGfmStrongEm = /(?:[^\s\p{P}\p{S}]|~)/u;
  var blockSkip = /\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g;
  var emStrongLDelimCore = /^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/;
  var emStrongLDelim = edit(emStrongLDelimCore, "u").replace(/punct/g, _punctuation).getRegex();
  var emStrongLDelimGfm = edit(emStrongLDelimCore, "u").replace(/punct/g, _punctuationGfmStrongEm).getRegex();
  var emStrongRDelimAstCore = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
  var emStrongRDelimAst = edit(emStrongRDelimAstCore, "gu").replace(/notPunctSpace/g, _notPunctuationOrSpace).replace(/punctSpace/g, _punctuationOrSpace).replace(/punct/g, _punctuation).getRegex();
  var emStrongRDelimAstGfm = edit(emStrongRDelimAstCore, "gu").replace(/notPunctSpace/g, _notPunctuationOrSpaceGfmStrongEm).replace(/punctSpace/g, _punctuationOrSpaceGfmStrongEm).replace(/punct/g, _punctuationGfmStrongEm).getRegex();
  var emStrongRDelimUnd = edit(
    "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)",
    "gu"
  ).replace(/notPunctSpace/g, _notPunctuationOrSpace).replace(/punctSpace/g, _punctuationOrSpace).replace(/punct/g, _punctuation).getRegex();
  var anyPunctuation = edit(/\\(punct)/, "gu").replace(/punct/g, _punctuation).getRegex();
  var autolink = edit(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
  var _inlineComment = edit(_comment).replace("(?:-->|$)", "-->").getRegex();
  var tag = edit(
    "^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>"
  ).replace("comment", _inlineComment).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
  var _inlineLabel = /(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/;
  var link = edit(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label", _inlineLabel).replace("href", /<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title", /"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex();
  var reflink = edit(/^!?\[(label)\]\[(ref)\]/).replace("label", _inlineLabel).replace("ref", _blockLabel).getRegex();
  var nolink = edit(/^!?\[(ref)\](?:\[\])?/).replace("ref", _blockLabel).getRegex();
  var reflinkSearch = edit("reflink|nolink(?!\\()", "g").replace("reflink", reflink).replace("nolink", nolink).getRegex();
  var inlineNormal = {
    _backpedal: noopTest,
    // only used for GFM url
    anyPunctuation,
    autolink,
    blockSkip,
    br,
    code: inlineCode,
    del: noopTest,
    emStrongLDelim,
    emStrongRDelimAst,
    emStrongRDelimUnd,
    escape,
    link,
    nolink,
    punctuation,
    reflink,
    reflinkSearch,
    tag,
    text: inlineText,
    url: noopTest
  };
  var inlinePedantic = {
    ...inlineNormal,
    link: edit(/^!?\[(label)\]\((.*?)\)/).replace("label", _inlineLabel).getRegex(),
    reflink: edit(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", _inlineLabel).getRegex()
  };
  var inlineGfm = {
    ...inlineNormal,
    emStrongRDelimAst: emStrongRDelimAstGfm,
    emStrongLDelim: emStrongLDelimGfm,
    url: edit(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/, "i").replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),
    _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,
    del: /^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,
    text: /^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/
  };
  var inlineBreaks = {
    ...inlineGfm,
    br: edit(br).replace("{2,}", "*").getRegex(),
    text: edit(inlineGfm.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex()
  };
  var block = {
    normal: blockNormal,
    gfm: blockGfm,
    pedantic: blockPedantic
  };
  var inline = {
    normal: inlineNormal,
    gfm: inlineGfm,
    breaks: inlineBreaks,
    pedantic: inlinePedantic
  };
  var escapeReplacements = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };
  var getEscapeReplacement = (ch) => escapeReplacements[ch];
  function escape2(html22, encode) {
    if (encode) {
      if (other.escapeTest.test(html22)) {
        return html22.replace(other.escapeReplace, getEscapeReplacement);
      }
    } else {
      if (other.escapeTestNoEncode.test(html22)) {
        return html22.replace(other.escapeReplaceNoEncode, getEscapeReplacement);
      }
    }
    return html22;
  }
  function cleanUrl(href) {
    try {
      href = encodeURI(href).replace(other.percentDecode, "%");
    } catch {
      return null;
    }
    return href;
  }
  function splitCells(tableRow, count) {
    const row = tableRow.replace(other.findPipe, (match, offset, str) => {
      let escaped = false;
      let curr = offset;
      while (--curr >= 0 && str[curr] === "\\") escaped = !escaped;
      if (escaped) {
        return "|";
      } else {
        return " |";
      }
    }), cells = row.split(other.splitPipe);
    let i = 0;
    if (!cells[0].trim()) {
      cells.shift();
    }
    if (cells.length > 0 && !cells.at(-1)?.trim()) {
      cells.pop();
    }
    if (count) {
      if (cells.length > count) {
        cells.splice(count);
      } else {
        while (cells.length < count) cells.push("");
      }
    }
    for (; i < cells.length; i++) {
      cells[i] = cells[i].trim().replace(other.slashPipe, "|");
    }
    return cells;
  }
  function rtrim(str, c, invert) {
    const l = str.length;
    if (l === 0) {
      return "";
    }
    let suffLen = 0;
    while (suffLen < l) {
      const currChar = str.charAt(l - suffLen - 1);
      if (currChar === c && !invert) {
        suffLen++;
      } else if (currChar !== c && invert) {
        suffLen++;
      } else {
        break;
      }
    }
    return str.slice(0, l - suffLen);
  }
  function findClosingBracket(str, b) {
    if (str.indexOf(b[1]) === -1) {
      return -1;
    }
    let level = 0;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === "\\") {
        i++;
      } else if (str[i] === b[0]) {
        level++;
      } else if (str[i] === b[1]) {
        level--;
        if (level < 0) {
          return i;
        }
      }
    }
    if (level > 0) {
      return -2;
    }
    return -1;
  }
  function outputLink(cap, link2, raw, lexer2, rules) {
    const href = link2.href;
    const title = link2.title || null;
    const text2 = cap[1].replace(rules.other.outputLinkReplace, "$1");
    lexer2.state.inLink = true;
    const token = {
      type: cap[0].charAt(0) === "!" ? "image" : "link",
      raw,
      href,
      title,
      text: text2,
      tokens: lexer2.inlineTokens(text2)
    };
    lexer2.state.inLink = false;
    return token;
  }
  function indentCodeCompensation(raw, text2, rules) {
    const matchIndentToCode = raw.match(rules.other.indentCodeCompensation);
    if (matchIndentToCode === null) {
      return text2;
    }
    const indentToCode = matchIndentToCode[1];
    return text2.split("\n").map((node) => {
      const matchIndentInNode = node.match(rules.other.beginningSpace);
      if (matchIndentInNode === null) {
        return node;
      }
      const [indentInNode] = matchIndentInNode;
      if (indentInNode.length >= indentToCode.length) {
        return node.slice(indentToCode.length);
      }
      return node;
    }).join("\n");
  }
  var _Tokenizer = class {
    options;
    rules;
    // set by the lexer
    lexer;
    // set by the lexer
    constructor(options2) {
      this.options = options2 || _defaults;
    }
    space(src) {
      const cap = this.rules.block.newline.exec(src);
      if (cap && cap[0].length > 0) {
        return {
          type: "space",
          raw: cap[0]
        };
      }
    }
    code(src) {
      const cap = this.rules.block.code.exec(src);
      if (cap) {
        const text2 = cap[0].replace(this.rules.other.codeRemoveIndent, "");
        return {
          type: "code",
          raw: cap[0],
          codeBlockStyle: "indented",
          text: !this.options.pedantic ? rtrim(text2, "\n") : text2
        };
      }
    }
    fences(src) {
      const cap = this.rules.block.fences.exec(src);
      if (cap) {
        const raw = cap[0];
        const text2 = indentCodeCompensation(raw, cap[3] || "", this.rules);
        return {
          type: "code",
          raw,
          lang: cap[2] ? cap[2].trim().replace(this.rules.inline.anyPunctuation, "$1") : cap[2],
          text: text2
        };
      }
    }
    heading(src) {
      const cap = this.rules.block.heading.exec(src);
      if (cap) {
        let text2 = cap[2].trim();
        if (this.rules.other.endingHash.test(text2)) {
          const trimmed = rtrim(text2, "#");
          if (this.options.pedantic) {
            text2 = trimmed.trim();
          } else if (!trimmed || this.rules.other.endingSpaceChar.test(trimmed)) {
            text2 = trimmed.trim();
          }
        }
        return {
          type: "heading",
          raw: cap[0],
          depth: cap[1].length,
          text: text2,
          tokens: this.lexer.inline(text2)
        };
      }
    }
    hr(src) {
      const cap = this.rules.block.hr.exec(src);
      if (cap) {
        return {
          type: "hr",
          raw: rtrim(cap[0], "\n")
        };
      }
    }
    blockquote(src) {
      const cap = this.rules.block.blockquote.exec(src);
      if (cap) {
        let lines = rtrim(cap[0], "\n").split("\n");
        let raw = "";
        let text2 = "";
        const tokens = [];
        while (lines.length > 0) {
          let inBlockquote = false;
          const currentLines = [];
          let i;
          for (i = 0; i < lines.length; i++) {
            if (this.rules.other.blockquoteStart.test(lines[i])) {
              currentLines.push(lines[i]);
              inBlockquote = true;
            } else if (!inBlockquote) {
              currentLines.push(lines[i]);
            } else {
              break;
            }
          }
          lines = lines.slice(i);
          const currentRaw = currentLines.join("\n");
          const currentText = currentRaw.replace(this.rules.other.blockquoteSetextReplace, "\n    $1").replace(this.rules.other.blockquoteSetextReplace2, "");
          raw = raw ? `${raw}
${currentRaw}` : currentRaw;
          text2 = text2 ? `${text2}
${currentText}` : currentText;
          const top = this.lexer.state.top;
          this.lexer.state.top = true;
          this.lexer.blockTokens(currentText, tokens, true);
          this.lexer.state.top = top;
          if (lines.length === 0) {
            break;
          }
          const lastToken = tokens.at(-1);
          if (lastToken?.type === "code") {
            break;
          } else if (lastToken?.type === "blockquote") {
            const oldToken = lastToken;
            const newText = oldToken.raw + "\n" + lines.join("\n");
            const newToken = this.blockquote(newText);
            tokens[tokens.length - 1] = newToken;
            raw = raw.substring(0, raw.length - oldToken.raw.length) + newToken.raw;
            text2 = text2.substring(0, text2.length - oldToken.text.length) + newToken.text;
            break;
          } else if (lastToken?.type === "list") {
            const oldToken = lastToken;
            const newText = oldToken.raw + "\n" + lines.join("\n");
            const newToken = this.list(newText);
            tokens[tokens.length - 1] = newToken;
            raw = raw.substring(0, raw.length - lastToken.raw.length) + newToken.raw;
            text2 = text2.substring(0, text2.length - oldToken.raw.length) + newToken.raw;
            lines = newText.substring(tokens.at(-1).raw.length).split("\n");
            continue;
          }
        }
        return {
          type: "blockquote",
          raw,
          tokens,
          text: text2
        };
      }
    }
    list(src) {
      let cap = this.rules.block.list.exec(src);
      if (cap) {
        let bull = cap[1].trim();
        const isordered = bull.length > 1;
        const list2 = {
          type: "list",
          raw: "",
          ordered: isordered,
          start: isordered ? +bull.slice(0, -1) : "",
          loose: false,
          items: []
        };
        bull = isordered ? `\\d{1,9}\\${bull.slice(-1)}` : `\\${bull}`;
        if (this.options.pedantic) {
          bull = isordered ? bull : "[*+-]";
        }
        const itemRegex = this.rules.other.listItemRegex(bull);
        let endsWithBlankLine = false;
        while (src) {
          let endEarly = false;
          let raw = "";
          let itemContents = "";
          if (!(cap = itemRegex.exec(src))) {
            break;
          }
          if (this.rules.block.hr.test(src)) {
            break;
          }
          raw = cap[0];
          src = src.substring(raw.length);
          let line = cap[2].split("\n", 1)[0].replace(this.rules.other.listReplaceTabs, (t) => " ".repeat(3 * t.length));
          let nextLine = src.split("\n", 1)[0];
          let blankLine = !line.trim();
          let indent = 0;
          if (this.options.pedantic) {
            indent = 2;
            itemContents = line.trimStart();
          } else if (blankLine) {
            indent = cap[1].length + 1;
          } else {
            indent = cap[2].search(this.rules.other.nonSpaceChar);
            indent = indent > 4 ? 1 : indent;
            itemContents = line.slice(indent);
            indent += cap[1].length;
          }
          if (blankLine && this.rules.other.blankLine.test(nextLine)) {
            raw += nextLine + "\n";
            src = src.substring(nextLine.length + 1);
            endEarly = true;
          }
          if (!endEarly) {
            const nextBulletRegex = this.rules.other.nextBulletRegex(indent);
            const hrRegex = this.rules.other.hrRegex(indent);
            const fencesBeginRegex = this.rules.other.fencesBeginRegex(indent);
            const headingBeginRegex = this.rules.other.headingBeginRegex(indent);
            const htmlBeginRegex = this.rules.other.htmlBeginRegex(indent);
            while (src) {
              const rawLine = src.split("\n", 1)[0];
              let nextLineWithoutTabs;
              nextLine = rawLine;
              if (this.options.pedantic) {
                nextLine = nextLine.replace(this.rules.other.listReplaceNesting, "  ");
                nextLineWithoutTabs = nextLine;
              } else {
                nextLineWithoutTabs = nextLine.replace(this.rules.other.tabCharGlobal, "    ");
              }
              if (fencesBeginRegex.test(nextLine)) {
                break;
              }
              if (headingBeginRegex.test(nextLine)) {
                break;
              }
              if (htmlBeginRegex.test(nextLine)) {
                break;
              }
              if (nextBulletRegex.test(nextLine)) {
                break;
              }
              if (hrRegex.test(nextLine)) {
                break;
              }
              if (nextLineWithoutTabs.search(this.rules.other.nonSpaceChar) >= indent || !nextLine.trim()) {
                itemContents += "\n" + nextLineWithoutTabs.slice(indent);
              } else {
                if (blankLine) {
                  break;
                }
                if (line.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4) {
                  break;
                }
                if (fencesBeginRegex.test(line)) {
                  break;
                }
                if (headingBeginRegex.test(line)) {
                  break;
                }
                if (hrRegex.test(line)) {
                  break;
                }
                itemContents += "\n" + nextLine;
              }
              if (!blankLine && !nextLine.trim()) {
                blankLine = true;
              }
              raw += rawLine + "\n";
              src = src.substring(rawLine.length + 1);
              line = nextLineWithoutTabs.slice(indent);
            }
          }
          if (!list2.loose) {
            if (endsWithBlankLine) {
              list2.loose = true;
            } else if (this.rules.other.doubleBlankLine.test(raw)) {
              endsWithBlankLine = true;
            }
          }
          let istask = null;
          let ischecked;
          if (this.options.gfm) {
            istask = this.rules.other.listIsTask.exec(itemContents);
            if (istask) {
              ischecked = istask[0] !== "[ ] ";
              itemContents = itemContents.replace(this.rules.other.listReplaceTask, "");
            }
          }
          list2.items.push({
            type: "list_item",
            raw,
            task: !!istask,
            checked: ischecked,
            loose: false,
            text: itemContents,
            tokens: []
          });
          list2.raw += raw;
        }
        const lastItem = list2.items.at(-1);
        if (lastItem) {
          lastItem.raw = lastItem.raw.trimEnd();
          lastItem.text = lastItem.text.trimEnd();
        } else {
          return;
        }
        list2.raw = list2.raw.trimEnd();
        for (let i = 0; i < list2.items.length; i++) {
          this.lexer.state.top = false;
          list2.items[i].tokens = this.lexer.blockTokens(list2.items[i].text, []);
          if (!list2.loose) {
            const spacers = list2.items[i].tokens.filter((t) => t.type === "space");
            const hasMultipleLineBreaks = spacers.length > 0 && spacers.some((t) => this.rules.other.anyLine.test(t.raw));
            list2.loose = hasMultipleLineBreaks;
          }
        }
        if (list2.loose) {
          for (let i = 0; i < list2.items.length; i++) {
            list2.items[i].loose = true;
          }
        }
        return list2;
      }
    }
    html(src) {
      const cap = this.rules.block.html.exec(src);
      if (cap) {
        const token = {
          type: "html",
          block: true,
          raw: cap[0],
          pre: cap[1] === "pre" || cap[1] === "script" || cap[1] === "style",
          text: cap[0]
        };
        return token;
      }
    }
    def(src) {
      const cap = this.rules.block.def.exec(src);
      if (cap) {
        const tag2 = cap[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal, " ");
        const href = cap[2] ? cap[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "";
        const title = cap[3] ? cap[3].substring(1, cap[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : cap[3];
        return {
          type: "def",
          tag: tag2,
          raw: cap[0],
          href,
          title
        };
      }
    }
    table(src) {
      const cap = this.rules.block.table.exec(src);
      if (!cap) {
        return;
      }
      if (!this.rules.other.tableDelimiter.test(cap[2])) {
        return;
      }
      const headers = splitCells(cap[1]);
      const aligns = cap[2].replace(this.rules.other.tableAlignChars, "").split("|");
      const rows = cap[3]?.trim() ? cap[3].replace(this.rules.other.tableRowBlankLine, "").split("\n") : [];
      const item = {
        type: "table",
        raw: cap[0],
        header: [],
        align: [],
        rows: []
      };
      if (headers.length !== aligns.length) {
        return;
      }
      for (const align of aligns) {
        if (this.rules.other.tableAlignRight.test(align)) {
          item.align.push("right");
        } else if (this.rules.other.tableAlignCenter.test(align)) {
          item.align.push("center");
        } else if (this.rules.other.tableAlignLeft.test(align)) {
          item.align.push("left");
        } else {
          item.align.push(null);
        }
      }
      for (let i = 0; i < headers.length; i++) {
        item.header.push({
          text: headers[i],
          tokens: this.lexer.inline(headers[i]),
          header: true,
          align: item.align[i]
        });
      }
      for (const row of rows) {
        item.rows.push(splitCells(row, item.header.length).map((cell, i) => {
          return {
            text: cell,
            tokens: this.lexer.inline(cell),
            header: false,
            align: item.align[i]
          };
        }));
      }
      return item;
    }
    lheading(src) {
      const cap = this.rules.block.lheading.exec(src);
      if (cap) {
        return {
          type: "heading",
          raw: cap[0],
          depth: cap[2].charAt(0) === "=" ? 1 : 2,
          text: cap[1],
          tokens: this.lexer.inline(cap[1])
        };
      }
    }
    paragraph(src) {
      const cap = this.rules.block.paragraph.exec(src);
      if (cap) {
        const text2 = cap[1].charAt(cap[1].length - 1) === "\n" ? cap[1].slice(0, -1) : cap[1];
        return {
          type: "paragraph",
          raw: cap[0],
          text: text2,
          tokens: this.lexer.inline(text2)
        };
      }
    }
    text(src) {
      const cap = this.rules.block.text.exec(src);
      if (cap) {
        return {
          type: "text",
          raw: cap[0],
          text: cap[0],
          tokens: this.lexer.inline(cap[0])
        };
      }
    }
    escape(src) {
      const cap = this.rules.inline.escape.exec(src);
      if (cap) {
        return {
          type: "escape",
          raw: cap[0],
          text: cap[1]
        };
      }
    }
    tag(src) {
      const cap = this.rules.inline.tag.exec(src);
      if (cap) {
        if (!this.lexer.state.inLink && this.rules.other.startATag.test(cap[0])) {
          this.lexer.state.inLink = true;
        } else if (this.lexer.state.inLink && this.rules.other.endATag.test(cap[0])) {
          this.lexer.state.inLink = false;
        }
        if (!this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(cap[0])) {
          this.lexer.state.inRawBlock = true;
        } else if (this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(cap[0])) {
          this.lexer.state.inRawBlock = false;
        }
        return {
          type: "html",
          raw: cap[0],
          inLink: this.lexer.state.inLink,
          inRawBlock: this.lexer.state.inRawBlock,
          block: false,
          text: cap[0]
        };
      }
    }
    link(src) {
      const cap = this.rules.inline.link.exec(src);
      if (cap) {
        const trimmedUrl = cap[2].trim();
        if (!this.options.pedantic && this.rules.other.startAngleBracket.test(trimmedUrl)) {
          if (!this.rules.other.endAngleBracket.test(trimmedUrl)) {
            return;
          }
          const rtrimSlash = rtrim(trimmedUrl.slice(0, -1), "\\");
          if ((trimmedUrl.length - rtrimSlash.length) % 2 === 0) {
            return;
          }
        } else {
          const lastParenIndex = findClosingBracket(cap[2], "()");
          if (lastParenIndex === -2) {
            return;
          }
          if (lastParenIndex > -1) {
            const start = cap[0].indexOf("!") === 0 ? 5 : 4;
            const linkLen = start + cap[1].length + lastParenIndex;
            cap[2] = cap[2].substring(0, lastParenIndex);
            cap[0] = cap[0].substring(0, linkLen).trim();
            cap[3] = "";
          }
        }
        let href = cap[2];
        let title = "";
        if (this.options.pedantic) {
          const link2 = this.rules.other.pedanticHrefTitle.exec(href);
          if (link2) {
            href = link2[1];
            title = link2[3];
          }
        } else {
          title = cap[3] ? cap[3].slice(1, -1) : "";
        }
        href = href.trim();
        if (this.rules.other.startAngleBracket.test(href)) {
          if (this.options.pedantic && !this.rules.other.endAngleBracket.test(trimmedUrl)) {
            href = href.slice(1);
          } else {
            href = href.slice(1, -1);
          }
        }
        return outputLink(cap, {
          href: href ? href.replace(this.rules.inline.anyPunctuation, "$1") : href,
          title: title ? title.replace(this.rules.inline.anyPunctuation, "$1") : title
        }, cap[0], this.lexer, this.rules);
      }
    }
    reflink(src, links) {
      let cap;
      if ((cap = this.rules.inline.reflink.exec(src)) || (cap = this.rules.inline.nolink.exec(src))) {
        const linkString = (cap[2] || cap[1]).replace(this.rules.other.multipleSpaceGlobal, " ");
        const link2 = links[linkString.toLowerCase()];
        if (!link2) {
          const text2 = cap[0].charAt(0);
          return {
            type: "text",
            raw: text2,
            text: text2
          };
        }
        return outputLink(cap, link2, cap[0], this.lexer, this.rules);
      }
    }
    emStrong(src, maskedSrc, prevChar = "") {
      let match = this.rules.inline.emStrongLDelim.exec(src);
      if (!match) return;
      if (match[3] && prevChar.match(this.rules.other.unicodeAlphaNumeric)) return;
      const nextChar = match[1] || match[2] || "";
      if (!nextChar || !prevChar || this.rules.inline.punctuation.exec(prevChar)) {
        const lLength = [...match[0]].length - 1;
        let rDelim, rLength, delimTotal = lLength, midDelimTotal = 0;
        const endReg = match[0][0] === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd;
        endReg.lastIndex = 0;
        maskedSrc = maskedSrc.slice(-1 * src.length + lLength);
        while ((match = endReg.exec(maskedSrc)) != null) {
          rDelim = match[1] || match[2] || match[3] || match[4] || match[5] || match[6];
          if (!rDelim) continue;
          rLength = [...rDelim].length;
          if (match[3] || match[4]) {
            delimTotal += rLength;
            continue;
          } else if (match[5] || match[6]) {
            if (lLength % 3 && !((lLength + rLength) % 3)) {
              midDelimTotal += rLength;
              continue;
            }
          }
          delimTotal -= rLength;
          if (delimTotal > 0) continue;
          rLength = Math.min(rLength, rLength + delimTotal + midDelimTotal);
          const lastCharLength = [...match[0]][0].length;
          const raw = src.slice(0, lLength + match.index + lastCharLength + rLength);
          if (Math.min(lLength, rLength) % 2) {
            const text22 = raw.slice(1, -1);
            return {
              type: "em",
              raw,
              text: text22,
              tokens: this.lexer.inlineTokens(text22)
            };
          }
          const text2 = raw.slice(2, -2);
          return {
            type: "strong",
            raw,
            text: text2,
            tokens: this.lexer.inlineTokens(text2)
          };
        }
      }
    }
    codespan(src) {
      const cap = this.rules.inline.code.exec(src);
      if (cap) {
        let text2 = cap[2].replace(this.rules.other.newLineCharGlobal, " ");
        const hasNonSpaceChars = this.rules.other.nonSpaceChar.test(text2);
        const hasSpaceCharsOnBothEnds = this.rules.other.startingSpaceChar.test(text2) && this.rules.other.endingSpaceChar.test(text2);
        if (hasNonSpaceChars && hasSpaceCharsOnBothEnds) {
          text2 = text2.substring(1, text2.length - 1);
        }
        return {
          type: "codespan",
          raw: cap[0],
          text: text2
        };
      }
    }
    br(src) {
      const cap = this.rules.inline.br.exec(src);
      if (cap) {
        return {
          type: "br",
          raw: cap[0]
        };
      }
    }
    del(src) {
      const cap = this.rules.inline.del.exec(src);
      if (cap) {
        return {
          type: "del",
          raw: cap[0],
          text: cap[2],
          tokens: this.lexer.inlineTokens(cap[2])
        };
      }
    }
    autolink(src) {
      const cap = this.rules.inline.autolink.exec(src);
      if (cap) {
        let text2, href;
        if (cap[2] === "@") {
          text2 = cap[1];
          href = "mailto:" + text2;
        } else {
          text2 = cap[1];
          href = text2;
        }
        return {
          type: "link",
          raw: cap[0],
          text: text2,
          href,
          tokens: [
            {
              type: "text",
              raw: text2,
              text: text2
            }
          ]
        };
      }
    }
    url(src) {
      let cap;
      if (cap = this.rules.inline.url.exec(src)) {
        let text2, href;
        if (cap[2] === "@") {
          text2 = cap[0];
          href = "mailto:" + text2;
        } else {
          let prevCapZero;
          do {
            prevCapZero = cap[0];
            cap[0] = this.rules.inline._backpedal.exec(cap[0])?.[0] ?? "";
          } while (prevCapZero !== cap[0]);
          text2 = cap[0];
          if (cap[1] === "www.") {
            href = "http://" + cap[0];
          } else {
            href = cap[0];
          }
        }
        return {
          type: "link",
          raw: cap[0],
          text: text2,
          href,
          tokens: [
            {
              type: "text",
              raw: text2,
              text: text2
            }
          ]
        };
      }
    }
    inlineText(src) {
      const cap = this.rules.inline.text.exec(src);
      if (cap) {
        const escaped = this.lexer.state.inRawBlock;
        return {
          type: "text",
          raw: cap[0],
          text: cap[0],
          escaped
        };
      }
    }
  };
  var _Lexer = class __Lexer {
    tokens;
    options;
    state;
    tokenizer;
    inlineQueue;
    constructor(options2) {
      this.tokens = [];
      this.tokens.links = /* @__PURE__ */ Object.create(null);
      this.options = options2 || _defaults;
      this.options.tokenizer = this.options.tokenizer || new _Tokenizer();
      this.tokenizer = this.options.tokenizer;
      this.tokenizer.options = this.options;
      this.tokenizer.lexer = this;
      this.inlineQueue = [];
      this.state = {
        inLink: false,
        inRawBlock: false,
        top: true
      };
      const rules = {
        other,
        block: block.normal,
        inline: inline.normal
      };
      if (this.options.pedantic) {
        rules.block = block.pedantic;
        rules.inline = inline.pedantic;
      } else if (this.options.gfm) {
        rules.block = block.gfm;
        if (this.options.breaks) {
          rules.inline = inline.breaks;
        } else {
          rules.inline = inline.gfm;
        }
      }
      this.tokenizer.rules = rules;
    }
    /**
     * Expose Rules
     */
    static get rules() {
      return {
        block,
        inline
      };
    }
    /**
     * Static Lex Method
     */
    static lex(src, options2) {
      const lexer2 = new __Lexer(options2);
      return lexer2.lex(src);
    }
    /**
     * Static Lex Inline Method
     */
    static lexInline(src, options2) {
      const lexer2 = new __Lexer(options2);
      return lexer2.inlineTokens(src);
    }
    /**
     * Preprocessing
     */
    lex(src) {
      src = src.replace(other.carriageReturn, "\n");
      this.blockTokens(src, this.tokens);
      for (let i = 0; i < this.inlineQueue.length; i++) {
        const next = this.inlineQueue[i];
        this.inlineTokens(next.src, next.tokens);
      }
      this.inlineQueue = [];
      return this.tokens;
    }
    blockTokens(src, tokens = [], lastParagraphClipped = false) {
      if (this.options.pedantic) {
        src = src.replace(other.tabCharGlobal, "    ").replace(other.spaceLine, "");
      }
      while (src) {
        let token;
        if (this.options.extensions?.block?.some((extTokenizer) => {
          if (token = extTokenizer.call({ lexer: this }, src, tokens)) {
            src = src.substring(token.raw.length);
            tokens.push(token);
            return true;
          }
          return false;
        })) {
          continue;
        }
        if (token = this.tokenizer.space(src)) {
          src = src.substring(token.raw.length);
          const lastToken = tokens.at(-1);
          if (token.raw.length === 1 && lastToken !== void 0) {
            lastToken.raw += "\n";
          } else {
            tokens.push(token);
          }
          continue;
        }
        if (token = this.tokenizer.code(src)) {
          src = src.substring(token.raw.length);
          const lastToken = tokens.at(-1);
          if (lastToken?.type === "paragraph" || lastToken?.type === "text") {
            lastToken.raw += "\n" + token.raw;
            lastToken.text += "\n" + token.text;
            this.inlineQueue.at(-1).src = lastToken.text;
          } else {
            tokens.push(token);
          }
          continue;
        }
        if (token = this.tokenizer.fences(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.heading(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.hr(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.blockquote(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.list(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.html(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.def(src)) {
          src = src.substring(token.raw.length);
          const lastToken = tokens.at(-1);
          if (lastToken?.type === "paragraph" || lastToken?.type === "text") {
            lastToken.raw += "\n" + token.raw;
            lastToken.text += "\n" + token.raw;
            this.inlineQueue.at(-1).src = lastToken.text;
          } else if (!this.tokens.links[token.tag]) {
            this.tokens.links[token.tag] = {
              href: token.href,
              title: token.title
            };
          }
          continue;
        }
        if (token = this.tokenizer.table(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.lheading(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        let cutSrc = src;
        if (this.options.extensions?.startBlock) {
          let startIndex = Infinity;
          const tempSrc = src.slice(1);
          let tempStart;
          this.options.extensions.startBlock.forEach((getStartIndex) => {
            tempStart = getStartIndex.call({ lexer: this }, tempSrc);
            if (typeof tempStart === "number" && tempStart >= 0) {
              startIndex = Math.min(startIndex, tempStart);
            }
          });
          if (startIndex < Infinity && startIndex >= 0) {
            cutSrc = src.substring(0, startIndex + 1);
          }
        }
        if (this.state.top && (token = this.tokenizer.paragraph(cutSrc))) {
          const lastToken = tokens.at(-1);
          if (lastParagraphClipped && lastToken?.type === "paragraph") {
            lastToken.raw += "\n" + token.raw;
            lastToken.text += "\n" + token.text;
            this.inlineQueue.pop();
            this.inlineQueue.at(-1).src = lastToken.text;
          } else {
            tokens.push(token);
          }
          lastParagraphClipped = cutSrc.length !== src.length;
          src = src.substring(token.raw.length);
          continue;
        }
        if (token = this.tokenizer.text(src)) {
          src = src.substring(token.raw.length);
          const lastToken = tokens.at(-1);
          if (lastToken?.type === "text") {
            lastToken.raw += "\n" + token.raw;
            lastToken.text += "\n" + token.text;
            this.inlineQueue.pop();
            this.inlineQueue.at(-1).src = lastToken.text;
          } else {
            tokens.push(token);
          }
          continue;
        }
        if (src) {
          const errMsg = "Infinite loop on byte: " + src.charCodeAt(0);
          if (this.options.silent) {
            console.error(errMsg);
            break;
          } else {
            throw new Error(errMsg);
          }
        }
      }
      this.state.top = true;
      return tokens;
    }
    inline(src, tokens = []) {
      this.inlineQueue.push({ src, tokens });
      return tokens;
    }
    /**
     * Lexing/Compiling
     */
    inlineTokens(src, tokens = []) {
      let maskedSrc = src;
      let match = null;
      if (this.tokens.links) {
        const links = Object.keys(this.tokens.links);
        if (links.length > 0) {
          while ((match = this.tokenizer.rules.inline.reflinkSearch.exec(maskedSrc)) != null) {
            if (links.includes(match[0].slice(match[0].lastIndexOf("[") + 1, -1))) {
              maskedSrc = maskedSrc.slice(0, match.index) + "[" + "a".repeat(match[0].length - 2) + "]" + maskedSrc.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex);
            }
          }
        }
      }
      while ((match = this.tokenizer.rules.inline.anyPunctuation.exec(maskedSrc)) != null) {
        maskedSrc = maskedSrc.slice(0, match.index) + "++" + maskedSrc.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);
      }
      while ((match = this.tokenizer.rules.inline.blockSkip.exec(maskedSrc)) != null) {
        maskedSrc = maskedSrc.slice(0, match.index) + "[" + "a".repeat(match[0].length - 2) + "]" + maskedSrc.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);
      }
      let keepPrevChar = false;
      let prevChar = "";
      while (src) {
        if (!keepPrevChar) {
          prevChar = "";
        }
        keepPrevChar = false;
        let token;
        if (this.options.extensions?.inline?.some((extTokenizer) => {
          if (token = extTokenizer.call({ lexer: this }, src, tokens)) {
            src = src.substring(token.raw.length);
            tokens.push(token);
            return true;
          }
          return false;
        })) {
          continue;
        }
        if (token = this.tokenizer.escape(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.tag(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.link(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.reflink(src, this.tokens.links)) {
          src = src.substring(token.raw.length);
          const lastToken = tokens.at(-1);
          if (token.type === "text" && lastToken?.type === "text") {
            lastToken.raw += token.raw;
            lastToken.text += token.text;
          } else {
            tokens.push(token);
          }
          continue;
        }
        if (token = this.tokenizer.emStrong(src, maskedSrc, prevChar)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.codespan(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.br(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.del(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (token = this.tokenizer.autolink(src)) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        if (!this.state.inLink && (token = this.tokenizer.url(src))) {
          src = src.substring(token.raw.length);
          tokens.push(token);
          continue;
        }
        let cutSrc = src;
        if (this.options.extensions?.startInline) {
          let startIndex = Infinity;
          const tempSrc = src.slice(1);
          let tempStart;
          this.options.extensions.startInline.forEach((getStartIndex) => {
            tempStart = getStartIndex.call({ lexer: this }, tempSrc);
            if (typeof tempStart === "number" && tempStart >= 0) {
              startIndex = Math.min(startIndex, tempStart);
            }
          });
          if (startIndex < Infinity && startIndex >= 0) {
            cutSrc = src.substring(0, startIndex + 1);
          }
        }
        if (token = this.tokenizer.inlineText(cutSrc)) {
          src = src.substring(token.raw.length);
          if (token.raw.slice(-1) !== "_") {
            prevChar = token.raw.slice(-1);
          }
          keepPrevChar = true;
          const lastToken = tokens.at(-1);
          if (lastToken?.type === "text") {
            lastToken.raw += token.raw;
            lastToken.text += token.text;
          } else {
            tokens.push(token);
          }
          continue;
        }
        if (src) {
          const errMsg = "Infinite loop on byte: " + src.charCodeAt(0);
          if (this.options.silent) {
            console.error(errMsg);
            break;
          } else {
            throw new Error(errMsg);
          }
        }
      }
      return tokens;
    }
  };
  var _Renderer = class {
    options;
    parser;
    // set by the parser
    constructor(options2) {
      this.options = options2 || _defaults;
    }
    space(token) {
      return "";
    }
    code({ text: text2, lang, escaped }) {
      const langString = (lang || "").match(other.notSpaceStart)?.[0];
      const code = text2.replace(other.endingNewline, "") + "\n";
      if (!langString) {
        return "<pre><code>" + (escaped ? code : escape2(code, true)) + "</code></pre>\n";
      }
      return '<pre><code class="language-' + escape2(langString) + '">' + (escaped ? code : escape2(code, true)) + "</code></pre>\n";
    }
    blockquote({ tokens }) {
      const body = this.parser.parse(tokens);
      return `<blockquote>
${body}</blockquote>
`;
    }
    html({ text: text2 }) {
      return text2;
    }
    heading({ tokens, depth }) {
      return `<h${depth}>${this.parser.parseInline(tokens)}</h${depth}>
`;
    }
    hr(token) {
      return "<hr>\n";
    }
    list(token) {
      const ordered = token.ordered;
      const start = token.start;
      let body = "";
      for (let j = 0; j < token.items.length; j++) {
        const item = token.items[j];
        body += this.listitem(item);
      }
      const type = ordered ? "ol" : "ul";
      const startAttr = ordered && start !== 1 ? ' start="' + start + '"' : "";
      return "<" + type + startAttr + ">\n" + body + "</" + type + ">\n";
    }
    listitem(item) {
      let itemBody = "";
      if (item.task) {
        const checkbox = this.checkbox({ checked: !!item.checked });
        if (item.loose) {
          if (item.tokens[0]?.type === "paragraph") {
            item.tokens[0].text = checkbox + " " + item.tokens[0].text;
            if (item.tokens[0].tokens && item.tokens[0].tokens.length > 0 && item.tokens[0].tokens[0].type === "text") {
              item.tokens[0].tokens[0].text = checkbox + " " + escape2(item.tokens[0].tokens[0].text);
              item.tokens[0].tokens[0].escaped = true;
            }
          } else {
            item.tokens.unshift({
              type: "text",
              raw: checkbox + " ",
              text: checkbox + " ",
              escaped: true
            });
          }
        } else {
          itemBody += checkbox + " ";
        }
      }
      itemBody += this.parser.parse(item.tokens, !!item.loose);
      return `<li>${itemBody}</li>
`;
    }
    checkbox({ checked }) {
      return "<input " + (checked ? 'checked="" ' : "") + 'disabled="" type="checkbox">';
    }
    paragraph({ tokens }) {
      return `<p>${this.parser.parseInline(tokens)}</p>
`;
    }
    table(token) {
      let header = "";
      let cell = "";
      for (let j = 0; j < token.header.length; j++) {
        cell += this.tablecell(token.header[j]);
      }
      header += this.tablerow({ text: cell });
      let body = "";
      for (let j = 0; j < token.rows.length; j++) {
        const row = token.rows[j];
        cell = "";
        for (let k = 0; k < row.length; k++) {
          cell += this.tablecell(row[k]);
        }
        body += this.tablerow({ text: cell });
      }
      if (body) body = `<tbody>${body}</tbody>`;
      return "<table>\n<thead>\n" + header + "</thead>\n" + body + "</table>\n";
    }
    tablerow({ text: text2 }) {
      return `<tr>
${text2}</tr>
`;
    }
    tablecell(token) {
      const content = this.parser.parseInline(token.tokens);
      const type = token.header ? "th" : "td";
      const tag2 = token.align ? `<${type} align="${token.align}">` : `<${type}>`;
      return tag2 + content + `</${type}>
`;
    }
    /**
     * span level renderer
     */
    strong({ tokens }) {
      return `<strong>${this.parser.parseInline(tokens)}</strong>`;
    }
    em({ tokens }) {
      return `<em>${this.parser.parseInline(tokens)}</em>`;
    }
    codespan({ text: text2 }) {
      return `<code>${escape2(text2, true)}</code>`;
    }
    br(token) {
      return "<br>";
    }
    del({ tokens }) {
      return `<del>${this.parser.parseInline(tokens)}</del>`;
    }
    link({ href, title, tokens }) {
      const text2 = this.parser.parseInline(tokens);
      const cleanHref = cleanUrl(href);
      if (cleanHref === null) {
        return text2;
      }
      href = cleanHref;
      let out = '<a href="' + href + '"';
      if (title) {
        out += ' title="' + escape2(title) + '"';
      }
      out += ">" + text2 + "</a>";
      return out;
    }
    image({ href, title, text: text2, tokens }) {
      if (tokens) {
        text2 = this.parser.parseInline(tokens, this.parser.textRenderer);
      }
      const cleanHref = cleanUrl(href);
      if (cleanHref === null) {
        return escape2(text2);
      }
      href = cleanHref;
      let out = `<img src="${href}" alt="${text2}"`;
      if (title) {
        out += ` title="${escape2(title)}"`;
      }
      out += ">";
      return out;
    }
    text(token) {
      return "tokens" in token && token.tokens ? this.parser.parseInline(token.tokens) : "escaped" in token && token.escaped ? token.text : escape2(token.text);
    }
  };
  var _TextRenderer = class {
    // no need for block level renderers
    strong({ text: text2 }) {
      return text2;
    }
    em({ text: text2 }) {
      return text2;
    }
    codespan({ text: text2 }) {
      return text2;
    }
    del({ text: text2 }) {
      return text2;
    }
    html({ text: text2 }) {
      return text2;
    }
    text({ text: text2 }) {
      return text2;
    }
    link({ text: text2 }) {
      return "" + text2;
    }
    image({ text: text2 }) {
      return "" + text2;
    }
    br() {
      return "";
    }
  };
  var _Parser = class __Parser {
    options;
    renderer;
    textRenderer;
    constructor(options2) {
      this.options = options2 || _defaults;
      this.options.renderer = this.options.renderer || new _Renderer();
      this.renderer = this.options.renderer;
      this.renderer.options = this.options;
      this.renderer.parser = this;
      this.textRenderer = new _TextRenderer();
    }
    /**
     * Static Parse Method
     */
    static parse(tokens, options2) {
      const parser2 = new __Parser(options2);
      return parser2.parse(tokens);
    }
    /**
     * Static Parse Inline Method
     */
    static parseInline(tokens, options2) {
      const parser2 = new __Parser(options2);
      return parser2.parseInline(tokens);
    }
    /**
     * Parse Loop
     */
    parse(tokens, top = true) {
      let out = "";
      for (let i = 0; i < tokens.length; i++) {
        const anyToken = tokens[i];
        if (this.options.extensions?.renderers?.[anyToken.type]) {
          const genericToken = anyToken;
          const ret = this.options.extensions.renderers[genericToken.type].call({ parser: this }, genericToken);
          if (ret !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "html", "paragraph", "text"].includes(genericToken.type)) {
            out += ret || "";
            continue;
          }
        }
        const token = anyToken;
        switch (token.type) {
          case "space": {
            out += this.renderer.space(token);
            continue;
          }
          case "hr": {
            out += this.renderer.hr(token);
            continue;
          }
          case "heading": {
            out += this.renderer.heading(token);
            continue;
          }
          case "code": {
            out += this.renderer.code(token);
            continue;
          }
          case "table": {
            out += this.renderer.table(token);
            continue;
          }
          case "blockquote": {
            out += this.renderer.blockquote(token);
            continue;
          }
          case "list": {
            out += this.renderer.list(token);
            continue;
          }
          case "html": {
            out += this.renderer.html(token);
            continue;
          }
          case "paragraph": {
            out += this.renderer.paragraph(token);
            continue;
          }
          case "text": {
            let textToken = token;
            let body = this.renderer.text(textToken);
            while (i + 1 < tokens.length && tokens[i + 1].type === "text") {
              textToken = tokens[++i];
              body += "\n" + this.renderer.text(textToken);
            }
            if (top) {
              out += this.renderer.paragraph({
                type: "paragraph",
                raw: body,
                text: body,
                tokens: [{ type: "text", raw: body, text: body, escaped: true }]
              });
            } else {
              out += body;
            }
            continue;
          }
          default: {
            const errMsg = 'Token with "' + token.type + '" type was not found.';
            if (this.options.silent) {
              console.error(errMsg);
              return "";
            } else {
              throw new Error(errMsg);
            }
          }
        }
      }
      return out;
    }
    /**
     * Parse Inline Tokens
     */
    parseInline(tokens, renderer = this.renderer) {
      let out = "";
      for (let i = 0; i < tokens.length; i++) {
        const anyToken = tokens[i];
        if (this.options.extensions?.renderers?.[anyToken.type]) {
          const ret = this.options.extensions.renderers[anyToken.type].call({ parser: this }, anyToken);
          if (ret !== false || !["escape", "html", "link", "image", "strong", "em", "codespan", "br", "del", "text"].includes(anyToken.type)) {
            out += ret || "";
            continue;
          }
        }
        const token = anyToken;
        switch (token.type) {
          case "escape": {
            out += renderer.text(token);
            break;
          }
          case "html": {
            out += renderer.html(token);
            break;
          }
          case "link": {
            out += renderer.link(token);
            break;
          }
          case "image": {
            out += renderer.image(token);
            break;
          }
          case "strong": {
            out += renderer.strong(token);
            break;
          }
          case "em": {
            out += renderer.em(token);
            break;
          }
          case "codespan": {
            out += renderer.codespan(token);
            break;
          }
          case "br": {
            out += renderer.br(token);
            break;
          }
          case "del": {
            out += renderer.del(token);
            break;
          }
          case "text": {
            out += renderer.text(token);
            break;
          }
          default: {
            const errMsg = 'Token with "' + token.type + '" type was not found.';
            if (this.options.silent) {
              console.error(errMsg);
              return "";
            } else {
              throw new Error(errMsg);
            }
          }
        }
      }
      return out;
    }
  };
  var _Hooks = class {
    options;
    block;
    constructor(options2) {
      this.options = options2 || _defaults;
    }
    static passThroughHooks = /* @__PURE__ */ new Set([
      "preprocess",
      "postprocess",
      "processAllTokens"
    ]);
    /**
     * Process markdown before marked
     */
    preprocess(markdown) {
      return markdown;
    }
    /**
     * Process HTML after marked is finished
     */
    postprocess(html22) {
      return html22;
    }
    /**
     * Process all tokens before walk tokens
     */
    processAllTokens(tokens) {
      return tokens;
    }
    /**
     * Provide function to tokenize markdown
     */
    provideLexer() {
      return this.block ? _Lexer.lex : _Lexer.lexInline;
    }
    /**
     * Provide function to parse tokens
     */
    provideParser() {
      return this.block ? _Parser.parse : _Parser.parseInline;
    }
  };
  var Marked = class {
    defaults = _getDefaults();
    options = this.setOptions;
    parse = this.parseMarkdown(true);
    parseInline = this.parseMarkdown(false);
    Parser = _Parser;
    Renderer = _Renderer;
    TextRenderer = _TextRenderer;
    Lexer = _Lexer;
    Tokenizer = _Tokenizer;
    Hooks = _Hooks;
    constructor(...args) {
      this.use(...args);
    }
    /**
     * Run callback for every token
     */
    walkTokens(tokens, callback) {
      let values = [];
      for (const token of tokens) {
        values = values.concat(callback.call(this, token));
        switch (token.type) {
          case "table": {
            const tableToken = token;
            for (const cell of tableToken.header) {
              values = values.concat(this.walkTokens(cell.tokens, callback));
            }
            for (const row of tableToken.rows) {
              for (const cell of row) {
                values = values.concat(this.walkTokens(cell.tokens, callback));
              }
            }
            break;
          }
          case "list": {
            const listToken = token;
            values = values.concat(this.walkTokens(listToken.items, callback));
            break;
          }
          default: {
            const genericToken = token;
            if (this.defaults.extensions?.childTokens?.[genericToken.type]) {
              this.defaults.extensions.childTokens[genericToken.type].forEach((childTokens) => {
                const tokens2 = genericToken[childTokens].flat(Infinity);
                values = values.concat(this.walkTokens(tokens2, callback));
              });
            } else if (genericToken.tokens) {
              values = values.concat(this.walkTokens(genericToken.tokens, callback));
            }
          }
        }
      }
      return values;
    }
    use(...args) {
      const extensions = this.defaults.extensions || { renderers: {}, childTokens: {} };
      args.forEach((pack) => {
        const opts = { ...pack };
        opts.async = this.defaults.async || opts.async || false;
        if (pack.extensions) {
          pack.extensions.forEach((ext) => {
            if (!ext.name) {
              throw new Error("extension name required");
            }
            if ("renderer" in ext) {
              const prevRenderer = extensions.renderers[ext.name];
              if (prevRenderer) {
                extensions.renderers[ext.name] = function(...args2) {
                  let ret = ext.renderer.apply(this, args2);
                  if (ret === false) {
                    ret = prevRenderer.apply(this, args2);
                  }
                  return ret;
                };
              } else {
                extensions.renderers[ext.name] = ext.renderer;
              }
            }
            if ("tokenizer" in ext) {
              if (!ext.level || ext.level !== "block" && ext.level !== "inline") {
                throw new Error("extension level must be 'block' or 'inline'");
              }
              const extLevel = extensions[ext.level];
              if (extLevel) {
                extLevel.unshift(ext.tokenizer);
              } else {
                extensions[ext.level] = [ext.tokenizer];
              }
              if (ext.start) {
                if (ext.level === "block") {
                  if (extensions.startBlock) {
                    extensions.startBlock.push(ext.start);
                  } else {
                    extensions.startBlock = [ext.start];
                  }
                } else if (ext.level === "inline") {
                  if (extensions.startInline) {
                    extensions.startInline.push(ext.start);
                  } else {
                    extensions.startInline = [ext.start];
                  }
                }
              }
            }
            if ("childTokens" in ext && ext.childTokens) {
              extensions.childTokens[ext.name] = ext.childTokens;
            }
          });
          opts.extensions = extensions;
        }
        if (pack.renderer) {
          const renderer = this.defaults.renderer || new _Renderer(this.defaults);
          for (const prop in pack.renderer) {
            if (!(prop in renderer)) {
              throw new Error(`renderer '${prop}' does not exist`);
            }
            if (["options", "parser"].includes(prop)) {
              continue;
            }
            const rendererProp = prop;
            const rendererFunc = pack.renderer[rendererProp];
            const prevRenderer = renderer[rendererProp];
            renderer[rendererProp] = (...args2) => {
              let ret = rendererFunc.apply(renderer, args2);
              if (ret === false) {
                ret = prevRenderer.apply(renderer, args2);
              }
              return ret || "";
            };
          }
          opts.renderer = renderer;
        }
        if (pack.tokenizer) {
          const tokenizer = this.defaults.tokenizer || new _Tokenizer(this.defaults);
          for (const prop in pack.tokenizer) {
            if (!(prop in tokenizer)) {
              throw new Error(`tokenizer '${prop}' does not exist`);
            }
            if (["options", "rules", "lexer"].includes(prop)) {
              continue;
            }
            const tokenizerProp = prop;
            const tokenizerFunc = pack.tokenizer[tokenizerProp];
            const prevTokenizer = tokenizer[tokenizerProp];
            tokenizer[tokenizerProp] = (...args2) => {
              let ret = tokenizerFunc.apply(tokenizer, args2);
              if (ret === false) {
                ret = prevTokenizer.apply(tokenizer, args2);
              }
              return ret;
            };
          }
          opts.tokenizer = tokenizer;
        }
        if (pack.hooks) {
          const hooks = this.defaults.hooks || new _Hooks();
          for (const prop in pack.hooks) {
            if (!(prop in hooks)) {
              throw new Error(`hook '${prop}' does not exist`);
            }
            if (["options", "block"].includes(prop)) {
              continue;
            }
            const hooksProp = prop;
            const hooksFunc = pack.hooks[hooksProp];
            const prevHook = hooks[hooksProp];
            if (_Hooks.passThroughHooks.has(prop)) {
              hooks[hooksProp] = (arg) => {
                if (this.defaults.async) {
                  return Promise.resolve(hooksFunc.call(hooks, arg)).then((ret2) => {
                    return prevHook.call(hooks, ret2);
                  });
                }
                const ret = hooksFunc.call(hooks, arg);
                return prevHook.call(hooks, ret);
              };
            } else {
              hooks[hooksProp] = (...args2) => {
                let ret = hooksFunc.apply(hooks, args2);
                if (ret === false) {
                  ret = prevHook.apply(hooks, args2);
                }
                return ret;
              };
            }
          }
          opts.hooks = hooks;
        }
        if (pack.walkTokens) {
          const walkTokens2 = this.defaults.walkTokens;
          const packWalktokens = pack.walkTokens;
          opts.walkTokens = function(token) {
            let values = [];
            values.push(packWalktokens.call(this, token));
            if (walkTokens2) {
              values = values.concat(walkTokens2.call(this, token));
            }
            return values;
          };
        }
        this.defaults = { ...this.defaults, ...opts };
      });
      return this;
    }
    setOptions(opt) {
      this.defaults = { ...this.defaults, ...opt };
      return this;
    }
    lexer(src, options2) {
      return _Lexer.lex(src, options2 ?? this.defaults);
    }
    parser(tokens, options2) {
      return _Parser.parse(tokens, options2 ?? this.defaults);
    }
    parseMarkdown(blockType) {
      const parse2 = (src, options2) => {
        const origOpt = { ...options2 };
        const opt = { ...this.defaults, ...origOpt };
        const throwError = this.onError(!!opt.silent, !!opt.async);
        if (this.defaults.async === true && origOpt.async === false) {
          return throwError(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
        }
        if (typeof src === "undefined" || src === null) {
          return throwError(new Error("marked(): input parameter is undefined or null"));
        }
        if (typeof src !== "string") {
          return throwError(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(src) + ", string expected"));
        }
        if (opt.hooks) {
          opt.hooks.options = opt;
          opt.hooks.block = blockType;
        }
        const lexer2 = opt.hooks ? opt.hooks.provideLexer() : blockType ? _Lexer.lex : _Lexer.lexInline;
        const parser2 = opt.hooks ? opt.hooks.provideParser() : blockType ? _Parser.parse : _Parser.parseInline;
        if (opt.async) {
          return Promise.resolve(opt.hooks ? opt.hooks.preprocess(src) : src).then((src2) => lexer2(src2, opt)).then((tokens) => opt.hooks ? opt.hooks.processAllTokens(tokens) : tokens).then((tokens) => opt.walkTokens ? Promise.all(this.walkTokens(tokens, opt.walkTokens)).then(() => tokens) : tokens).then((tokens) => parser2(tokens, opt)).then((html22) => opt.hooks ? opt.hooks.postprocess(html22) : html22).catch(throwError);
        }
        try {
          if (opt.hooks) {
            src = opt.hooks.preprocess(src);
          }
          let tokens = lexer2(src, opt);
          if (opt.hooks) {
            tokens = opt.hooks.processAllTokens(tokens);
          }
          if (opt.walkTokens) {
            this.walkTokens(tokens, opt.walkTokens);
          }
          let html22 = parser2(tokens, opt);
          if (opt.hooks) {
            html22 = opt.hooks.postprocess(html22);
          }
          return html22;
        } catch (e) {
          return throwError(e);
        }
      };
      return parse2;
    }
    onError(silent, async) {
      return (e) => {
        e.message += "\nPlease report this to https://github.com/markedjs/marked.";
        if (silent) {
          const msg = "<p>An error occurred:</p><pre>" + escape2(e.message + "", true) + "</pre>";
          if (async) {
            return Promise.resolve(msg);
          }
          return msg;
        }
        if (async) {
          return Promise.reject(e);
        }
        throw e;
      };
    }
  };
  var markedInstance = new Marked();
  function marked(src, opt) {
    return markedInstance.parse(src, opt);
  }
  marked.options = marked.setOptions = function(options2) {
    markedInstance.setOptions(options2);
    marked.defaults = markedInstance.defaults;
    changeDefaults(marked.defaults);
    return marked;
  };
  marked.getDefaults = _getDefaults;
  marked.defaults = _defaults;
  marked.use = function(...args) {
    markedInstance.use(...args);
    marked.defaults = markedInstance.defaults;
    changeDefaults(marked.defaults);
    return marked;
  };
  marked.walkTokens = function(tokens, callback) {
    return markedInstance.walkTokens(tokens, callback);
  };
  marked.parseInline = markedInstance.parseInline;
  marked.Parser = _Parser;
  marked.parser = _Parser.parse;
  marked.Renderer = _Renderer;
  marked.TextRenderer = _TextRenderer;
  marked.Lexer = _Lexer;
  marked.lexer = _Lexer.lex;
  marked.Tokenizer = _Tokenizer;
  marked.Hooks = _Hooks;
  marked.parse = marked;
  var options = marked.options;
  var setOptions = marked.setOptions;
  var use = marked.use;
  var walkTokens = marked.walkTokens;
  var parseInline = marked.parseInline;
  var parser = _Parser.parse;
  var lexer = _Lexer.lex;

  // src/core/markdown.ts
  function md(src, opts = {}) {
    const blocks = [];
    let text2 = String(src || "").replace(/```[\w-]*\n?([\s\S]*?)```/g, (all, c) => {
      blocks.push(c);
      return `\0MRB${blocks.length - 1}\0` + "\n".repeat((all.match(/\n/g) || []).length);
    });
    const L = (a, b) => opts.lines ? ` data-l="${a}-${b ?? a}"` : "";
    const inline2 = (t) => {
      const codes = [];
      let s = esc(t).replace(/`([^`]+)`/g, (_, c) => {
        codes.push(c);
        return `\0MRC${codes.length - 1}\0`;
      });
      s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>").replace(/\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?/g, (m, ts) => {
        const sec = parseTs(ts);
        return sec == null ? m : `<a class="tslink" data-t="${sec}">[${ts}]</a>`;
      });
      return s.replace(/\u0000MRC(\d+)\u0000/g, (m, k) => {
        const idx = +k;
        return idx >= 0 && idx < codes.length ? `<code>${codes[idx]}</code>` : m;
      });
    };
    const out = [];
    let list2 = null;
    let para = [];
    let paraL = 0;
    let table = null;
    let tableL = 0;
    const flushPara = () => {
      if (para.length) {
        out.push(`<p${L(paraL, paraL + para.length - 1)}>` + para.map(inline2).join("<br>") + "</p>");
        para = [];
      }
    };
    const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    const flushTable = () => {
      if (!table) return;
      const [head, ...rows] = table;
      out.push(
        `<table${L(tableL, tableL + table.length)}><thead><tr>` + head.map((c) => `<th>${inline2(c)}</th>`).join("") + "</tr></thead><tbody>" + rows.map((r) => "<tr>" + r.map((c) => `<td>${inline2(c)}</td>`).join("") + "</tr>").join("") + "</tbody></table>"
      );
      table = null;
    };
    const lines = text2.split("\n");
    const flushList = () => {
      if (!list2) return;
      const startAttr = list2.tag === "ol" && list2.start && list2.start > 1 ? ` start="${list2.start}"` : "";
      out.push(
        `<${list2.tag}${startAttr}>` + list2.items.map((i) => `<li${i.lvl ? ` class="lvl lvl-${Math.min(i.lvl, 4)}"` : ""}${L(i.l)}>${inline2(i.t)}</li>`).join("") + `</${list2.tag}>`
      );
      list2 = null;
    };
    const indentW = (s) => s.replace(/\t/g, "    ").length;
    const addItem = (tag2, t, li, w, start) => {
      if (!list2 || list2.tag !== tag2) {
        flushList();
        list2 = { tag: tag2, items: [], start, stack: [] };
      }
      const st = list2.stack;
      while (st.length && w < st[st.length - 1]) st.pop();
      if (!st.length || w > st[st.length - 1]) st.push(w);
      list2.items.push({ t, l: li, lvl: st.length - 1 });
    };
    const sameListNext = (li) => {
      let k = li + 1;
      while (k < lines.length && !lines[k].trim()) k++;
      const nx = lines[k] || "";
      return !!list2 && (list2.tag === "ol" ? /^\s*\d+[.)]\s+/.test(nx) : /^\s*[-*+]\s+/.test(nx));
    };
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li].trimEnd();
      let m;
      if (table && /^\s*\|/.test(line)) {
        table.push(cells(line));
        continue;
      }
      if (table) flushTable();
      if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-{2,}/.test(lines[li + 1] || "")) {
        flushPara();
        flushList();
        table = [cells(line)];
        tableL = li;
        li++;
        continue;
      }
      if (m = line.trim().match(/^\u0000MRB(\d+)\u0000$/)) {
        const k = +m[1];
        if (k >= 0 && k < blocks.length) {
          flushPara();
          flushList();
          const n = (blocks[k].match(/\n/g) || []).length;
          out.push(`<pre${L(li, li + n + 1)}><code>${esc(blocks[k])}</code></pre>`);
        }
      } else if (m = line.trim().match(/^!\[\[\s*原书图示\s*第\s*(\d{1,4})\s*页\s*([^@\]]*?)\s*(?:@\s*([\d.\s,，]+))?\s*\]\]$/)) {
        flushPara();
        flushList();
        out.push(
          `<figure class="book-fig"${L(li)} data-pn="${m[1]}" data-reg="${esc((m[3] || "").trim())}"><img alt="" title="点击看大图"><figcaption class="tts-skip">原书图示　第 ${m[1]} 页　${esc(m[2] || "")}</figcaption></figure>`
        );
      } else if (m = line.trim().match(/^!\[\[\s*画面\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\]\]$/)) {
        flushPara();
        flushList();
        const t = parseTs(m[1]);
        out.push(
          `<figure class="shot-fig tts-skip"${L(li)} data-ft="${t}"><img alt="" draggable="false" title="点击看大图，拖动调整位置"><figcaption class="tts-skip">${opts.figureTimes ? `<a class="tslink" data-t="${t}">[${m[1]}]</a>` : ""}</figcaption></figure>`
        );
      } else if (m = line.match(/^(#{1,6})\s+(.*)/)) {
        flushPara();
        flushList();
        const n = Math.min(4, m[1].length);
        out.push(`<h${n}${L(li)}>${inline2(m[2])}</h${n}>`);
      } else if (m = line.match(/^(\s*)[-*+]\s+(.*)/)) {
        flushPara();
        addItem("ul", m[2], li, indentW(m[1]));
      } else if (m = line.match(/^(\s*)(\d+)[.)]\s+(.*)/)) {
        flushPara();
        addItem("ol", m[3], li, indentW(m[1]), +m[2]);
      } else if (m = line.match(/^>\s?(.*)/)) {
        flushPara();
        flushList();
        out.push(`<blockquote${L(li)}>${inline2(m[1])}</blockquote>`);
      } else if (!line.trim()) {
        flushPara();
        if (!sameListNext(li)) flushList();
      } else {
        flushList();
        if (!para.length) paraL = li;
        para.push(line);
      }
    }
    flushPara();
    flushList();
    flushTable();
    return sanitizeHtml(out.join(""));
  }
  function renderPlainMarkdown(src) {
    const html3 = marked.parse(String(src || ""), { async: false, breaks: true, gfm: true });
    return sanitizeHtml(html3);
  }
  function bookMd(src) {
    const linkPages = (s) => s.replace(/(^|[\s（(，、：:])(PDF\s*第\s*(\d+)(?:\s*[–\-~—]\s*\d+)?\s*页?|第\s*(\d+)(?:\s*[–\-~—]\s*\d+)?\s*页|P\s*(\d+)(?:\s*[–\-~—]\s*P?\d+)?)/g, (m, pre, body, p1, p2, p3) => {
      const p = p1 || p2 || p3;
      return pre + `<a class="pglink" data-p="${p}">${body}</a>`;
    });
    const html3 = md(src).replace(
      /<code>[\s\S]*?<\/code>|<pre[\s\S]*?<\/pre>|<[^>]+>|[^<]+/g,
      (seg) => seg.startsWith("<") ? seg : linkPages(seg)
    );
    return sanitizeHtml(html3);
  }
  var StickyScroll = class {
    box;
    sticky = true;
    onScrollBound;
    constructor(box) {
      this.box = box;
      this.onScrollBound = () => {
        const dist = this.box.scrollHeight - this.box.scrollTop - this.box.clientHeight;
        this.sticky = dist <= 48;
      };
      this.box.addEventListener("scroll", this.onScrollBound, { passive: true });
    }
    isSticky() {
      return this.sticky;
    }
    forceBottom() {
      this.sticky = true;
      this.box.scrollTop = this.box.scrollHeight;
    }
    follow() {
      if (this.sticky) {
        this.box.scrollTop = this.box.scrollHeight;
      }
    }
    destroy() {
      this.box.removeEventListener("scroll", this.onScrollBound);
    }
  };
  var StreamMdRenderer = class {
    target;
    renderFn;
    onAfterRender;
    settledHost;
    tailHost;
    settledBlocks = [];
    latestText = "";
    rafId = 0;
    stickyScroll = null;
    constructor(target, options2 = {}) {
      this.target = target;
      this.renderFn = options2.renderFn || ((t) => md(t));
      this.onAfterRender = options2.onAfterRender;
      this.settledHost = document.createElement("div");
      this.settledHost.className = "stream-settled";
      this.tailHost = document.createElement("div");
      this.tailHost.className = "stream-tail";
      this.target.textContent = "";
      this.target.appendChild(this.settledHost);
      this.target.appendChild(this.tailHost);
      if (options2.scrollBox) {
        this.stickyScroll = new StickyScroll(options2.scrollBox);
      }
    }
    update(fullText) {
      this.latestText = fullText || "";
      if (!this.rafId) {
        this.rafId = requestAnimationFrame(() => {
          this.rafId = 0;
          this.flush();
        });
      }
    }
    flush() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      const blocks = splitTopLevelBlocks(this.latestText);
      const settledCount = Math.max(0, blocks.length - 1);
      if (settledCount < this.settledBlocks.length) {
        this.settledBlocks = [];
        this.settledHost.textContent = "";
      }
      for (let i = 0; i < settledCount; i++) {
        if (this.settledBlocks[i] === blocks[i]) continue;
        if (i < this.settledBlocks.length) {
          this.settledBlocks = [];
          this.settledHost.textContent = "";
          i = -1;
          continue;
        }
        const frag = document.createElement("div");
        frag.innerHTML = this.renderFn(blocks[i]);
        if (this.onAfterRender) this.onAfterRender(frag);
        while (frag.firstChild) {
          this.settledHost.appendChild(frag.firstChild);
        }
        this.settledBlocks.push(blocks[i]);
      }
      const tailText = blocks.length ? blocks[blocks.length - 1] : "";
      this.tailHost.innerHTML = tailText ? this.renderFn(tailText) : "";
      if (this.onAfterRender && tailText) this.onAfterRender(this.tailHost);
      if (this.stickyScroll) this.stickyScroll.follow();
    }
    destroy() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      this.stickyScroll?.destroy();
      this.stickyScroll = null;
    }
  };
  function splitTopLevelBlocks(text2) {
    const lines = String(text2 || "").split("\n");
    const blocks = [];
    let cur = [];
    let inFence = false;
    for (const line of lines) {
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        cur.push(line);
        continue;
      }
      if (!inFence && !line.trim() && cur.length) {
        blocks.push(cur.join("\n"));
        cur = [];
        continue;
      }
      cur.push(line);
    }
    if (cur.length) blocks.push(cur.join("\n"));
    return blocks;
  }

  // src/components/modal.ts
  var queue = [];
  var active = false;
  function ensureModalDom() {
    let dlg = $("#dlgModal");
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = "dlgModal";
    dlg.className = "dialog modal-dlg";
    dlg.innerHTML = `
    <form method="dialog" id="modalForm">
      <h2 id="modalTitle">提示</h2>
      <div class="modal-msg" id="modalMsg"></div>
      <div class="field" id="modalInputWrap" hidden>
        <input id="modalInput" type="text" autocomplete="off">
      </div>
      <div class="dialog-btns">
        <button type="button" class="btn" id="modalCancel">取消</button>
        <button type="submit" class="btn primary" id="modalOk">确定</button>
      </div>
    </form>
  `;
    document.body.appendChild(dlg);
    return dlg;
  }
  function pump() {
    if (active || !queue.length) return;
    active = true;
    const item = queue.shift();
    const dlg = ensureModalDom();
    const titleEl = $("#modalTitle", dlg);
    const msgEl = $("#modalMsg", dlg);
    const wrapEl = $("#modalInputWrap", dlg);
    const inputEl = $("#modalInput", dlg);
    const cancelBtn = $("#modalCancel", dlg);
    const okBtn = $("#modalOk", dlg);
    const form = $("#modalForm", dlg);
    titleEl.textContent = item.opts?.title || (item.kind === "prompt" ? "请输入" : item.kind === "alert" ? "提示" : "请确认");
    msgEl.textContent = item.message;
    okBtn.textContent = item.opts?.okText || "确定";
    okBtn.className = "btn " + (item.opts?.danger ? "danger" : "primary");
    cancelBtn.textContent = item.opts?.cancelText || "取消";
    cancelBtn.hidden = item.kind === "alert";
    if (item.kind === "prompt") {
      wrapEl.hidden = false;
      inputEl.value = item.defaultValue || "";
      inputEl.placeholder = item.opts?.placeholder || "";
    } else {
      wrapEl.hidden = true;
      inputEl.value = "";
    }
    const finish = (val) => {
      form.onsubmit = null;
      cancelBtn.onclick = null;
      dlg.oncancel = null;
      if (dlg.open) dlg.close();
      active = false;
      item.resolve(val);
      pump();
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      if (item.kind === "prompt") finish(inputEl.value);
      else if (item.kind === "confirm") finish(true);
      else finish(void 0);
    };
    cancelBtn.onclick = () => {
      finish(item.kind === "prompt" ? null : false);
    };
    dlg.oncancel = (e) => {
      e.preventDefault();
      finish(item.kind === "prompt" ? null : false);
    };
    if (!dlg.open) dlg.showModal();
    if (item.kind === "prompt") {
      setTimeout(() => {
        inputEl.focus();
        inputEl.select();
      }, 20);
    } else {
      setTimeout(() => okBtn.focus(), 20);
    }
  }
  function showConfirm(message, opts = {}) {
    return new Promise((resolve) => {
      queue.push({ kind: "confirm", message, opts, resolve });
      pump();
    });
  }
  function showPrompt(message, defaultValue = "", opts = {}) {
    return new Promise((resolve) => {
      queue.push({ kind: "prompt", message, defaultValue, opts, resolve });
      pump();
    });
  }

  // src/core/undo.ts
  var MAX_UNDO = 60;
  function makeSnapshot() {
    return {
      segments: JSON.parse(JSON.stringify(S.doc && S.doc.segments || [])),
      sub_shots: JSON.parse(JSON.stringify(S.doc && S.doc.sub_shots || [])),
      doubts: JSON.parse(JSON.stringify(S.doc && S.doc.doubts || [])),
      fixes: JSON.parse(JSON.stringify(S.doc && S.doc.fixes || []))
    };
  }
  function pushCueUndo() {
    if (!S.doc) return;
    S.undo.push(makeSnapshot());
    if (S.undo.length > MAX_UNDO) S.undo.shift();
    S.redo = [];
    S.undoTarget = "cues";
    syncUndoButtons();
  }
  function applyCueSnapshot(raw) {
    if (!S.doc || !raw) return;
    const snap = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (Array.isArray(snap)) {
      S.doc.segments = snap;
    } else if (Array.isArray(snap.segs)) {
      S.doc.segments = snap.segs;
    } else if (Array.isArray(snap.segments)) {
      S.doc.segments = snap.segments;
      if (Array.isArray(snap.sub_shots)) {
        if (Array.isArray(S.doc.sub_shots) && S.doc.sub_shots.length === snap.sub_shots.length) {
          for (let k = 0; k < snap.sub_shots.length; k++) {
            const cur = S.doc.sub_shots[k], next = snap.sub_shots[k];
            for (const key of Object.keys(cur)) {
              if (!(key in next)) delete cur[key];
            }
            Object.assign(cur, next);
          }
        } else {
          S.doc.sub_shots = snap.sub_shots;
        }
      }
      if (Array.isArray(snap.doubts)) S.doc.doubts = snap.doubts;
      if (Array.isArray(snap.fixes)) S.doc.fixes = snap.fixes;
    }
  }
  function syncUndoButtons() {
    const btnUndo = $("#btnUndo");
    const btnRedo = $("#btnRedo");
    if (btnUndo) btnUndo.disabled = !S.undo.length;
    if (btnRedo) btnRedo.disabled = !S.redo.length;
  }

  // src/components/toast.ts
  function topDialogHost() {
    const dlgs = document.querySelectorAll("dialog[open]");
    return dlgs.length ? dlgs[dlgs.length - 1] : document.body;
  }
  function showTopLayer(el) {
    const anyEl = el;
    if (typeof anyEl.showPopover === "function") {
      if (!el.hasAttribute("popover")) el.setAttribute("popover", "manual");
      try {
        if (el.matches(":popover-open")) anyEl.hidePopover();
        anyEl.showPopover();
        return;
      } catch (_) {
      }
    }
    const hostParent = topDialogHost();
    if (el.parentElement !== hostParent) {
      hostParent.appendChild(el);
      if (hostParent instanceof HTMLDialogElement) {
        hostParent.addEventListener("close", () => {
          if (el.parentElement === hostParent) document.body.appendChild(el);
        }, { once: true });
      }
    }
  }
  function hideTopLayer(el) {
    const anyEl = el;
    if (typeof anyEl.hidePopover === "function") {
      try {
        if (el.matches(":popover-open")) anyEl.hidePopover();
      } catch (_) {
      }
    }
  }
  function toast(msg, opts = {}) {
    const el = document.createElement("div");
    el.className = "toast" + (opts.error ? " error" : "");
    const span = document.createElement("span");
    span.textContent = msg;
    el.appendChild(span);
    const host = $("#toasts");
    const removeToast = () => {
      el.remove();
      if (host && !host.children.length) hideTopLayer(host);
    };
    if (opts.action) {
      const b = document.createElement("button");
      b.className = "btn small";
      b.textContent = opts.action.label;
      b.onclick = () => {
        opts.action.run();
        removeToast();
      };
      el.appendChild(b);
    }
    if (host) {
      host.appendChild(el);
      showTopLayer(host);
    }
    setTimeout(removeToast, opts.ms || (opts.error ? 8e3 : 3500));
    return el;
  }
  function fail(e) {
    const msg = e?.message || String(e);
    toast(msg, { error: true });
    logToFile("warn", "提示错误：" + esc(msg));
  }

  // src/components/commandPalette.ts
  var deps = null;
  var selectedIdx = 0;
  var filtered = [];
  function ensureDom() {
    let dlg = $("#dlgCmdPalette");
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = "dlgCmdPalette";
    dlg.className = "dialog cmd-dlg";
    dlg.innerHTML = `
    <div class="cmd-wrap">
      <div class="cmd-input-row">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input id="cmdSearchInput" type="text" placeholder="搜索课程、书籍、老师，或输入命令…（↑↓ 选择，Enter 执行，Esc 关闭）" autocomplete="off">
      </div>
      <div class="cmd-list" id="cmdList"></div>
    </div>
  `;
    document.body.appendChild(dlg);
    const input = $("#cmdSearchInput", dlg);
    input.addEventListener("input", () => {
      selectedIdx = 0;
      renderResults(input.value);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length) {
          selectedIdx = (selectedIdx + 1) % filtered.length;
          syncHighlight();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length) {
          selectedIdx = (selectedIdx - 1 + filtered.length) % filtered.length;
          syncHighlight();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = filtered[selectedIdx];
        if (item) {
          dlg.close();
          item.run();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        dlg.close();
      }
    });
    dlg.addEventListener("pointerdown", (e) => {
      if (e.target === dlg) dlg.close();
    });
    return dlg;
  }
  function buildItems() {
    if (!deps) return [];
    const list2 = [
      { id: "cmd-tasks", group: "命令", title: "打开任务中心", sub: "查看正在运行和排队的整理任务", keywords: "task queue 队列 后台", run: () => deps.openTaskCenter() },
      { id: "cmd-settings", group: "命令", title: "打开设置", sub: "AI 服务、每项 AI 工作、Gemini 方案 A、外观", keywords: "settings config gemini", run: () => deps.openSettings() },
      { id: "cmd-settings-tasks", group: "命令", title: "设置 → 每项 AI 工作（Gemini 推荐方案）", sub: "配置 10 项 AI 工作的模型与思考强度", keywords: "ai_tasks gemini 方案a", run: () => deps.openSettings("tasks") },
      { id: "cmd-theme", group: "命令", title: "切换深色 / 浅色主题", sub: "在当前主题与浅色主题间切换", keywords: "theme dark light", run: () => deps.toggleTheme() },
      { id: "cmd-view-course", group: "命令", title: "切换到「课程」视图", keywords: "course video 课程", run: () => deps.switchView("course") },
      { id: "cmd-view-book", group: "命令", title: "切换到「书籍」视图", keywords: "book pdf epub 书籍", run: () => deps.switchView("book") },
      { id: "cmd-view-mentor", group: "命令", title: "切换到「老师工作台」", keywords: "mentor teacher 老师 圆桌", run: () => deps.switchView("mentor") }
    ];
    if (S.doc) {
      const canClip = S.mode === "book" ? (S.doc.chapters || []).some((c) => (c.md || "").trim()) : (S.doc.segments || []).length > 0;
      list2.push({ id: "cmd-save", group: "命令", title: "保存当前文档", sub: "Ctrl+S", keywords: "save 保存", run: () => deps.saveDoc() });
      if (canClip) {
        list2.push({ id: "cmd-clip", group: "命令", title: "剪藏到 Obsidian", sub: S.doc.title || "", keywords: "clip obsidian 剪藏", run: () => deps.doClip() });
      }
      if (S.mode !== "book") {
        list2.push({ id: "cmd-pipeline", group: "命令", title: "一键整理当前课程", sub: S.doc.title || "", keywords: "pipeline 整理", run: () => deps.openPipeline() });
      }
    }
    for (const f of deps.libFiles()) {
      const isBook = deps.kindOf(f) === "book";
      list2.push({
        id: "file-" + f.path,
        group: isBook ? "书籍" : "课程",
        title: f.name,
        sub: f.path,
        keywords: f.path,
        run: () => {
          deps.switchView(isBook ? "book" : "course");
          deps.openPath(f.path);
        }
      });
    }
    for (const m of deps.getMentors()) {
      list2.push({
        id: "mentor-" + m.id,
        group: "老师",
        title: m.name,
        sub: m.about || (m.distilled ? "已蒸馏" : "未蒸馏"),
        keywords: m.about || "",
        run: () => {
          deps.switchView("mentor");
          deps.openMentor(m.id);
        }
      });
    }
    return list2;
  }
  function renderResults(rawQ) {
    const host = $("#cmdList");
    if (!host) return;
    const q = rawQ.trim().toLowerCase();
    const all = buildItems();
    filtered = (q ? all.filter(
      (it) => it.title.toLowerCase().includes(q) || (it.sub || "").toLowerCase().includes(q) || (it.keywords || "").toLowerCase().includes(q) || it.group.toLowerCase().includes(q)
    ) : all).slice(0, 60);
    if (selectedIdx >= filtered.length) selectedIdx = Math.max(0, filtered.length - 1);
    if (!filtered.length) {
      host.innerHTML = '<div class="cmd-empty">没有找到匹配的课程、书籍、老师或命令</div>';
      return;
    }
    host.innerHTML = filtered.map((it, idx) => `
    <button type="button" class="cmd-item${idx === selectedIdx ? " active" : ""}" data-cmd-idx="${idx}">
      <span class="cmd-badge">${esc(it.group)}</span>
      <span class="cmd-main">
        <span class="cmd-title">${esc(it.title)}</span>
        ${it.sub ? `<span class="cmd-sub">${esc(it.sub)}</span>` : ""}
      </span>
    </button>
  `).join("");
    host.querySelectorAll(".cmd-item").forEach((btn) => {
      btn.onclick = () => {
        const idx = +(btn.dataset.cmdIdx ?? -1);
        const item = filtered[idx];
        if (item) {
          $("#dlgCmdPalette")?.close();
          item.run();
        }
      };
    });
  }
  function syncHighlight() {
    const host = $("#cmdList");
    if (!host) return;
    const items = host.querySelectorAll(".cmd-item");
    items.forEach((el, idx) => el.classList.toggle("active", idx === selectedIdx));
    const cur = items[selectedIdx];
    if (cur) cur.scrollIntoView({ block: "nearest" });
  }
  function initCommandPalette(d) {
    deps = d;
  }
  function openCommandPalette() {
    if (document.querySelector("dialog[open]")) return;
    const dlg = ensureDom();
    const input = $("#cmdSearchInput", dlg);
    input.value = "";
    selectedIdx = 0;
    renderResults("");
    dlg.showModal();
    setTimeout(() => input.focus(), 20);
  }

  // src/components/taskCenter.ts
  var deps2 = null;
  var drawerEl = null;
  function ensureDrawer() {
    if (drawerEl) return drawerEl;
    const d = document.createElement("aside");
    d.id = "taskDrawer";
    d.className = "task-drawer";
    d.hidden = true;
    d.innerHTML = `
    <div class="td-head">
      <b>任务中心</b>
      <span class="grow"></span>
      <button type="button" class="btn small" id="tdPauseResume" hidden></button>
      <button type="button" class="btn small" id="tdClear" hidden>清空已结束</button>
      <button type="button" class="btn icon-only small" id="tdClose" title="关闭">✕</button>
    </div>
    <div class="td-body" id="tdBody"></div>
  `;
    document.body.appendChild(d);
    drawerEl = d;
    $("#tdClose", d).onclick = () => closeTaskCenter();
    $("#tdPauseResume", d).onclick = async () => {
      try {
        const r = await api(S.bgPaused ? "bg_resume" : "bg_pause", {});
        deps2?.applyBg(r.items, r.paused);
        if (!r.paused) deps2?.pollBg();
        toast(r.paused ? "已暂停后台整理队列" : "已继续后台整理队列");
      } catch (e) {
        fail(e);
      }
    };
    $("#tdClear", d).onclick = async () => {
      try {
        const r = await api("bg_clear", {});
        deps2?.applyBg(r.items, r.paused);
      } catch (e) {
        fail(e);
      }
    };
    return d;
  }
  function initTaskCenter(d) {
    deps2 = d;
    const btn = $("#btnTaskCenter");
    if (btn) {
      btn.onclick = () => toggleTaskCenter();
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawerEl && !drawerEl.hidden && !document.querySelector("dialog[open]")) {
        closeTaskCenter();
      }
    });
    document.addEventListener("pointerdown", (e) => {
      if (!drawerEl || drawerEl.hidden) return;
      const t = e.target;
      if (t && (drawerEl.contains(t) || $("#btnTaskCenter")?.contains(t))) return;
      closeTaskCenter();
    });
    renderTaskCenter();
  }
  function openTaskCenter() {
    const d = ensureDrawer();
    d.hidden = false;
    renderTaskCenter();
  }
  function closeTaskCenter() {
    if (drawerEl) drawerEl.hidden = true;
  }
  function toggleTaskCenter() {
    const d = ensureDrawer();
    if (d.hidden) openTaskCenter();
    else closeTaskCenter();
  }
  function renderTaskCenter() {
    const bgActive = S.bg.filter((x) => x.status === "waiting" || x.status === "running");
    const activeJobs = [...S.activeJobs.values()];
    const liveCount = activeJobs.length + bgActive.length;
    const badge = $("#taskCenterBadge");
    const topBtn = $("#btnTaskCenter");
    if (badge) {
      badge.textContent = liveCount ? String(liveCount) : "";
      badge.hidden = !liveCount;
    }
    if (topBtn) {
      topBtn.classList.toggle("has-active", liveCount > 0);
    }
    if (!drawerEl || drawerEl.hidden) return;
    const body = $("#tdBody", drawerEl);
    const pauseBtn = $("#tdPauseResume", drawerEl);
    const clearBtn = $("#tdClear", drawerEl);
    pauseBtn.hidden = !bgActive.length;
    pauseBtn.textContent = S.bgPaused ? "继续队列" : "暂停队列";
    pauseBtn.className = "btn small " + (S.bgPaused ? "primary" : "");
    clearBtn.hidden = !S.bg.some((x) => x.status !== "waiting" && x.status !== "running");
    const blocks = [];
    if (activeJobs.length) {
      blocks.push('<div class="td-sec-title">当前即时任务</div>');
      for (const j of activeJobs) {
        const pct = Math.round((j.progress || 0) * 100);
        blocks.push(`
        <div class="td-card">
          <div class="td-row">
            <b>${esc(j.title ? `《${j.title}》` : "")}${esc(j.label || j.kind || "任务")}</b>
            <span class="td-pct">${pct}%</span>
          </div>
          <div class="td-msg">${esc(j.message || "处理中…")}</div>
          <div class="td-prog"><i style="width:${pct}%"></i></div>
          <div class="td-actions">
            <button type="button" class="btn small danger" data-td-cancel-job="${esc(j.id)}">取消</button>
          </div>
        </div>
      `);
      }
    }
    if (S.bg.length) {
      blocks.push(`<div class="td-sec-title">后台整理队列${S.bgPaused ? "（已暂停）" : ""}</div>`);
      const statusLabel = {
        waiting: "排队中",
        running: "整理中",
        done: "已完成",
        failed: "失败",
        cancelled: "已停止"
      };
      for (const b of S.bg) {
        const pct = Math.round((b.progress || 0) * 100);
        const isActive = b.status === "waiting" || b.status === "running";
        blocks.push(`
        <div class="td-card ${esc(b.status)}">
          <div class="td-row">
            <b>《${esc(b.title)}》</b>
            <span class="tag ${b.status === "done" ? "ok" : b.status === "failed" ? "warn" : b.status === "running" ? "acc" : ""}">${statusLabel[b.status] || esc(b.status)}${b.status === "running" ? ` ${pct}%` : ""}</span>
          </div>
          ${b.message ? `<div class="td-msg">${esc(b.message)}</div>` : ""}
          ${b.error ? `<div class="td-err">${esc(b.error)}</div>` : ""}
          ${b.status === "running" ? `<div class="td-prog"><i style="width:${pct}%"></i></div>` : ""}
          <div class="td-actions">
            <button type="button" class="btn small" data-td-open="${esc(b.path)}">打开</button>
            ${isActive ? `<button type="button" class="btn small danger" data-td-stop="${esc(b.id)}">${b.status === "running" ? "停止" : "移除"}</button>` : ""}
          </div>
        </div>
      `);
      }
    }
    if (!blocks.length) {
      body.innerHTML = '<div class="td-empty">当前没有正在运行或排队的任务。</div>';
      return;
    }
    body.innerHTML = blocks.join("");
    body.querySelectorAll("[data-td-cancel-job]").forEach((btn) => {
      btn.onclick = async () => {
        try {
          S.cancelPipeline = true;
          await api("cancel", { id: btn.dataset.tdCancelJob });
        } catch (e) {
          fail(e);
        }
      };
    });
    body.querySelectorAll("[data-td-open]").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.tdOpen) deps2?.openPath(btn.dataset.tdOpen);
      };
    });
    body.querySelectorAll("[data-td-stop]").forEach((btn) => {
      btn.onclick = async () => {
        try {
          const r = await api("bg_cancel", { id: btn.dataset.tdStop });
          deps2?.applyBg(r.items, r.paused);
        } catch (e) {
          fail(e);
        }
      };
    });
  }

  // src/modules/theme.ts
  var THEMES = [
    { id: "dark", name: "墨黑", bg: "#0e0e10", fg: "#ebe8e1" },
    { id: "purple", name: "帝王紫", bg: "#170f25", fg: "#efe9f7" },
    { id: "dim", name: "深灰", bg: "#24252a", fg: "#ecebe7" },
    { id: "light", name: "浅色", bg: "#fbf9f5", fg: "#22201c" }
  ];
  var ACCENTS = ["#e8b04a", "#ff8a3d", "#ff5a5a", "#b48cff", "#4c9bff", "#3ccf91", "#ece8df"];
  var FONTS = {
    yahei: '"Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", sans-serif',
    hei: 'SimHei, "Heiti SC", sans-serif',
    deng: 'DengXian, "Microsoft YaHei", sans-serif',
    song: 'SimSun, "Songti SC", serif',
    kai: "KaiTi, STKaiti, serif",
    fang: "FangSong, STFangsong, serif"
  };
  var TEXT_AREAS = {
    course_library: ["课程列表", "#libBody, #libSearch"],
    book_library: ["书籍列表", "#libBody, #libSearch"],
    teacher_list: ["老师列表", "#mentorList, #mentorSearch"],
    summary: ["课程重点", "#summaryBox, #summaryEdit"],
    course_chat: ["课程 AI 对话", "#chatBox, #chatInput"],
    book_source: ["原书文字版", "#bookText, #bkSrcText"],
    book_toc: ["书籍目录", "#bookToc .bk-toc-body"],
    book_note: ["书籍笔记", "#bkView, #bkEditor"],
    book_chat: ["书籍 AI 对话", "#bkChatBox, #bkChatInput"],
    mentor: ["老师内容（对话、圆桌、主题）", "#mentorMsgs, #mentorInput, #mentorDistill"],
    distill: ["老师蒸馏设置", "#dlgDistill > form, #dlgMulti > form"],
    prompts: ["AI 提示词", "#prList"]
  };
  var AREA_DEFAULTS = { font_size: 17, line_height: 1.6, gap: 9, width: 0, font_family: "yahei" };
  function areaTextStyle(area) {
    const s = S.settings || {};
    const fallback = {
      font_size: s.font_size ?? AREA_DEFAULTS.font_size,
      line_height: s.line_height ?? AREA_DEFAULTS.line_height,
      gap: s.cue_gap ?? AREA_DEFAULTS.gap,
      width: s.cue_width ?? AREA_DEFAULTS.width,
      font_family: s.font_family ?? AREA_DEFAULTS.font_family
    };
    const raw = s.text_styles && s.text_styles[area] || {};
    const size = clamp(Number(raw.font_size ?? fallback.font_size) || AREA_DEFAULTS.font_size, 12, 32);
    const line = +clamp(Number(raw.line_height ?? fallback.line_height) || AREA_DEFAULTS.line_height, 1.2, 2.5).toFixed(2);
    const gap = clamp(Number(raw.gap ?? fallback.gap) || 0, 0, 28);
    const width = clamp(Number(raw.width ?? fallback.width) || 0, 0, 1400);
    const font = FONTS[raw.font_family] ? raw.font_family : FONTS[fallback.font_family] ? fallback.font_family : "yahei";
    return { font_size: size, line_height: line, gap, width, font_family: font };
  }
  function applyAreaText(area) {
    if (!S.settings) return;
    const targets = area ? [[area, TEXT_AREAS[area]]] : Object.entries(TEXT_AREAS);
    for (const [key, meta] of targets) {
      if (!meta) continue;
      if ((key === "course_library" || key === "book_library") && !area) continue;
      const st = areaTextStyle(key);
      const w = st.width ? st.width + "px" : "none";
      const figW = st.width ? st.width + "px" : "100%";
      for (const el of $$(meta[1])) {
        el.classList.add("text-area");
        el.style.setProperty("--area-size", st.font_size + "px");
        el.style.setProperty("--area-line", String(st.line_height));
        el.style.setProperty("--area-gap", st.gap + "px");
        el.style.setProperty("--area-width", w);
        el.style.setProperty("--area-figure-width", figW);
        el.style.setProperty("--area-font", FONTS[st.font_family] || FONTS.yahei);
      }
    }
    if (!area) {
      applyAreaText(S.view === "book" ? "book_library" : "course_library");
    }
  }
  function setAreaText(area, patch) {
    if (!S.settings || !TEXT_AREAS[area]) return;
    S.settings.text_styles = S.settings.text_styles || {};
    S.settings.text_styles[area] = Object.assign(areaTextStyle(area), patch);
    applyAreaText(area);
  }
  function areaTextScope(btn) {
    const kind = btn.dataset.areaText || "";
    if (kind === "library") return S.view === "mentor" ? "teacher_list" : S.view === "book" ? "book_library" : "course_library";
    if (kind === "course") return $('.ai-tabs .tab[data-tab="chat"]')?.classList.contains("active") ? "course_chat" : "summary";
    if (kind === "book") return $("#bkNoteMode .on")?.dataset.m === "chat" ? "book_chat" : "book_note";
    return kind;
  }
  function bindAreaText() {
    const menu = document.createElement("div");
    menu.id = "areaTextMenu";
    menu.className = "menu text-menu area-text-menu";
    menu.innerHTML = `<div class="tm-title"><b id="atTitle"></b></div>
    <div class="tm-row"><span>字号</span><button type="button" data-area-step="font_size:-1">－</button><output id="atSize"></output><button type="button" data-area-step="font_size:1">＋</button></div>
    <div class="tm-row"><span>行距</span><button type="button" data-area-step="line_height:-0.1">－</button><output id="atLine"></output><button type="button" data-area-step="line_height:0.1">＋</button></div>
    <div class="tm-row"><span>间距</span><button type="button" data-area-step="gap:-2">－</button><output id="atGap"></output><button type="button" data-area-step="gap:2">＋</button></div>
    <div class="tm-row"><span>宽度</span><button type="button" data-area-step="width:-60">→←</button><output id="atWidth"></output><button type="button" data-area-step="width:60">←→</button></div>
    <div class="tm-row"><span>字体</span><select id="atFont" data-area-value="font_family">
      <option value="yahei">微软雅黑</option><option value="hei">黑体</option><option value="deng">等线</option>
      <option value="song">宋体</option><option value="kai">楷体</option><option value="fang">仿宋</option></select></div>
    <div class="tm-row"><span>主题</span><select id="atTheme" data-area-value="theme">${THEMES.map((t) => `<option value="${t.id}">${t.name}</option>`).join("")}</select></div>
    <div class="tm-row"><button type="button" class="btn small" id="atFollowCues" data-area-reset="1" style="width:100%">采用当前字幕设置</button></div>
    <p class="hint">字号、行距、间距、宽度、字体只影响这个区域，主题全软件共用。</p>`;
    document.body.appendChild(menu);
    let curArea = "";
    const sync = () => {
      if (!curArea || !S.settings) return;
      const st = areaTextStyle(curArea);
      menu.dataset.area = curArea;
      $("#atTitle", menu).textContent = (TEXT_AREAS[curArea] || [curArea])[0];
      $("#atSize", menu).textContent = st.font_size + "px";
      $("#atLine", menu).textContent = st.line_height.toFixed(1);
      $("#atGap", menu).textContent = st.gap + "px";
      $("#atWidth", menu).textContent = st.width ? st.width + "px" : "随窗口";
      $("#atFont", menu).value = st.font_family;
      $("#atTheme", menu).value = S.settings.theme || "dark";
    };
    const place = (btn) => {
      const r = btn.getBoundingClientRect();
      const mw = menu.offsetWidth || 256;
      const mh = menu.offsetHeight || 280;
      menu.style.left = clamp(r.right - mw, 8, Math.max(8, window.innerWidth - mw - 8)) + "px";
      const top = r.bottom + 6 + mh <= window.innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - mh - 6);
      menu.style.top = top + "px";
    };
    document.addEventListener("click", (e) => {
      const target = e.target;
      const btn = target.closest("[data-area-text]");
      if (btn) {
        e.stopPropagation();
        const area = areaTextScope(btn);
        const opening = !(menu.classList.contains("open") && curArea === area);
        $("#menuText")?.classList.remove("open");
        if (!opening) {
          menu.classList.remove("open");
          return;
        }
        curArea = area;
        const dlg = btn.closest("dialog");
        (dlg || document.body).appendChild(menu);
        sync();
        menu.classList.add("open");
        place(btn);
        return;
      }
      if (!target.closest("#areaTextMenu")) menu.classList.remove("open");
    });
    menu.addEventListener("click", (e) => e.stopPropagation());
    $$("[data-area-step]", menu).forEach((b) => b.onclick = () => {
      if (!curArea) return;
      const [k, d] = b.dataset.areaStep.split(":");
      const st = areaTextStyle(curArea);
      let next = st[k] + Number(d);
      if (k === "width") {
        if (!st.width) {
          const boxEl = $(TEXT_AREAS[curArea]?.[1] || "#summaryBox");
          const cw = boxEl?.clientWidth || 720;
          next = Number(d) < 0 ? Math.max(320, Math.min(720, Math.floor((cw - 60) / 20) * 20)) : 720;
        } else if (next < 320 || next > 1400) {
          next = 0;
        }
      }
      setAreaText(curArea, { [k]: next });
      sync();
      savePrefs({ text_styles: S.settings.text_styles });
    });
    $("#atFont", menu).onchange = (e) => {
      if (!curArea) return;
      setAreaText(curArea, { font_family: e.target.value });
      sync();
      savePrefs({ text_styles: S.settings.text_styles });
    };
    $("#atTheme", menu).onchange = (e) => {
      S.settings.theme = e.target.value;
      applyLook();
      sync();
      api("settings", { settings: { theme: S.settings.theme } }).catch(() => {
      });
    };
    $("#atFollowCues", menu).onclick = () => {
      if (!curArea) return;
      const s = S.settings;
      setAreaText(curArea, {
        font_size: s.font_size,
        line_height: s.line_height,
        gap: s.cue_gap,
        width: s.cue_width,
        font_family: s.font_family
      });
      sync();
      savePrefs();
    };
  }
  function applyAccentVars(accent) {
    const r = document.documentElement;
    const val = accent || "#e8b04a";
    r.style.setProperty("--accent", val);
    const m = val.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (m) {
      const [R2, G, B] = [1, 2, 3].map((i) => parseInt(m[i], 16));
      r.style.setProperty("--accent-weak", `rgba(${R2},${G},${B},.14)`);
      r.style.setProperty("--accent-line", `rgba(${R2},${G},${B},.42)`);
      const fg = (0.299 * R2 + 0.587 * G + 0.114 * B) / 255 > 0.6 ? "#141416" : "#ffffff";
      r.style.setProperty("--accent-fg", fg);
      r.style.setProperty("--accent-ink", fg);
    }
  }
  function applyLook(override) {
    const s = S.settings || {};
    const theme = override?.theme || s.theme || "dark";
    const accent = override?.accent || s.accent || "#e8b04a";
    document.documentElement.dataset.theme = theme;
    applyAccentVars(accent);
    const txTheme = $("#txTheme");
    if (txTheme) txTheme.value = theme;
    applyLayout();
  }
  function renderThemePickers(curTheme, curAccent) {
    const th = curTheme || S.settings?.theme || "dark";
    const ac = curAccent || S.settings?.accent || "#e8b04a";
    const themePick = $("#themePick");
    if (themePick) {
      themePick.innerHTML = THEMES.map(
        (t) => `<button type="button" class="theme-chip${th === t.id ? " active" : ""}" data-theme="${t.id}" data-th="${t.id}" style="background:${t.bg};color:${t.fg}">${t.name}</button>`
      ).join("");
    }
    const accentPick = $("#accentPick");
    if (accentPick) {
      accentPick.innerHTML = ACCENTS.map(
        (c) => `<button type="button" class="accent-dot${ac.toLowerCase() === c.toLowerCase() ? " active" : ""}" data-accent="${c}" data-ac="${c}" style="background:${c}"></button>`
      ).join("") + `<input type="color" id="accentCustom" value="${esc(ac)}" title="自己选颜色">`;
    }
  }
  function taskAi(task) {
    const s = S.settings || {};
    const t = (s.ai_tasks || {})[task] || {};
    const meta = (S.aiTasks || []).find((x) => x.id === task) || { slot: "chat" };
    const provider = t.provider || s[meta.slot] || "";
    const model = t.model || ((s.providers || {})[provider] || {}).chat_model || "";
    const effort = (S.effortProviders || []).includes(provider) ? t.effort || "" : "";
    return { provider, model, effort };
  }
  function applyLayout() {
    const s = S.settings;
    if (!s) return;
    const r = document.documentElement;
    r.style.setProperty("--cue-size", s.font_size + "px");
    r.style.setProperty("--cue-line", String(s.line_height));
    r.style.setProperty("--cue-gap", s.cue_gap + "px");
    r.style.setProperty("--cue-width", s.cue_width ? s.cue_width + "px" : "none");
    r.style.setProperty("--cue-font", FONTS[s.font_family] || FONTS.yahei);
    r.dataset.cueTools = s.cue_tools || "row";
    const lib = $("#library");
    const libSplit = $("#libSplit");
    const btnLib = $("#btnLibrary");
    if (lib) {
      lib.style.width = (s.lib_w || 270) + "px";
      lib.hidden = !s.sidebar;
    }
    if (libSplit) libSplit.hidden = !s.sidebar;
    if (btnLib) btnLib.classList.toggle("active", !!s.sidebar);
    const txSize = $("#txSize");
    const txLine = $("#txLine");
    const txGap = $("#txGap");
    const txWidth = $("#txWidth");
    const txFont = $("#txFont");
    const txTools = $("#txTools");
    if (txSize) txSize.textContent = s.font_size + "px";
    if (txLine) txLine.textContent = Number(s.line_height).toFixed(1);
    if (txGap) txGap.textContent = s.cue_gap + "px";
    if (txWidth) txWidth.textContent = s.cue_width ? s.cue_width + "px" : "随窗口";
    if (txFont) txFont.value = s.font_family;
    if (txTools) txTools.value = s.cue_tools || "row";
    const optFollow = $("#optFollow");
    const optTr = $("#optTr");
    const optOverlay = $("#optOverlay");
    const optPrintTsSum = $("#optPrintTsSum");
    const optPrintTsSubs = $("#optPrintTsSubs");
    if (optFollow) optFollow.checked = s.follow;
    if (optTr) optTr.checked = s.show_tr;
    if (optOverlay) optOverlay.checked = s.overlay;
    if (optPrintTsSum) optPrintTsSum.checked = !!s.print_ts_summary;
    if (optPrintTsSubs) optPrintTsSubs.checked = s.print_ts_subs !== false;
    const right = $("#right");
    const cues = $("#cues");
    const overlay = $("#overlay");
    if (right) right.classList.toggle("hide-tr", !s.show_tr);
    if (cues) cues.classList.toggle("hide-tr", !s.show_tr);
    if (overlay) overlay.hidden = !s.overlay;
    const main = $("#stageMain");
    const panel = $("#aiPanel");
    const left = $("#left");
    if (main && panel && left) {
      const side = s.ai_dock === "side";
      const hide = { video: !!s.video_hidden, subs: !!s.subs_hidden, ai: !!s.ai_hidden };
      const leftRail = hide.video && (side || hide.ai);
      main.classList.toggle("ai-side", side);
      main.classList.toggle("ai-collapsed", hide.ai);
      main.classList.toggle("video-hidden", hide.video);
      main.classList.toggle("subs-hidden", hide.subs);
      main.classList.toggle("left-rail", leftRail);
      const target = side ? $("#aiDockSide") : $("#aiDockBottom");
      if (target && panel.parentElement !== target) target.appendChild(panel);
      panel.classList.add("docked");
      $("#playerArea")?.classList.toggle("pane-collapsed", hide.video);
      right?.classList.toggle("pane-collapsed", hide.subs);
      panel.classList.toggle("pane-collapsed", hide.ai);
      $("#btnAiDock")?.classList.toggle("active", side);
      const stageW = $("#stage")?.getBoundingClientRect().width || 1200;
      const aiW = clamp(s.ai_w || 440, 280, Math.max(300, stageW * 0.65));
      const aiSide = $("#aiDockSide");
      if (aiSide) aiSide.style.width = aiW + "px";
      left.style.flex = "";
      left.style.width = side && !hide.ai ? `calc((100% - ${Math.round(aiW + 20)}px) * ${(s.split || 0.5).toFixed(3)})` : Math.round((s.split || 0.5) * 100) + "%";
      const pa = $("#playerArea");
      if (pa) {
        pa.style.flex = !side && !hide.ai && !hide.video && !$("#playerWrap")?.classList.contains("audio") ? `0 0 ${Math.round((s.video_h || 0.55) * 100)}%` : "";
      }
      const ttsActive = window.TTS?.active?.();
      if (ttsActive && ttsActive.root && ttsActive.root.closest(".pane-collapsed")) {
        window.ttsStop?.();
      }
    }
    const ai = taskAi($('.ai-tabs .tab[data-tab="chat"]')?.classList.contains("active") ? "chat" : "summary");
    const aiModel = $("#aiModel");
    if (aiModel) {
      aiModel.textContent = `${S.providerNames[ai.provider] || ai.provider} · ${ai.model || "未选模型"}${ai.effort ? " · 思考 " + ai.effort : ""}`;
    }
    const mentorAi = taskAi("mentor");
    const mentorModel = $("#mentorModel");
    if (mentorModel) {
      mentorModel.textContent = `${S.providerNames[mentorAi.provider] || mentorAi.provider} · ${mentorAi.model || "未选模型"}${mentorAi.effort ? " · 思考 " + mentorAi.effort : ""}`;
    }
    applyAreaText();
  }
  var PANE_KEY = { video: "video_hidden", subs: "subs_hidden", ai: "ai_hidden" };
  function setPane(pane, hide) {
    const s = S.settings;
    if (!s) return;
    if (hide && Object.entries(PANE_KEY).every(([x, key]) => x === pane || s[key])) {
      toast("至少要留一块，不能全部隐藏");
      return;
    }
    if (pane === "ai" && hide) $("#stageMain")?.classList.remove("ai-max");
    savePrefs({ [PANE_KEY[pane] || `${pane}_hidden`]: hide });
  }
  var prefTimer = null;
  var prefPatch = {};
  function savePrefs(patch) {
    if (patch && S.settings) {
      Object.assign(S.settings, patch);
      Object.assign(prefPatch, patch);
      applyLook();
    }
    clearTimeout(prefTimer);
    prefTimer = setTimeout(() => {
      const out = Object.keys(prefPatch).length ? { ...prefPatch } : {};
      prefPatch = {};
      if (!Object.keys(out).length && S.settings) {
        for (const k of LAYOUT_KEYS) out[k] = S.settings[k];
        for (const k of ["follow", "show_tr", "overlay", "print_ts_summary", "print_ts_subs"]) out[k] = S.settings[k];
      }
      api("settings", { settings: out }).catch(() => {
      });
    }, 400);
  }
  function keepLayout(prev) {
    if (!prev) return;
    for (const k of LAYOUT_KEYS) {
      if (prev[k] !== void 0 && k !== "text_styles") S.settings[k] = prev[k];
    }
    S.settings.text_styles = Object.assign({}, S.settings.text_styles || {}, prev.text_styles || {});
  }
  function populateThemeSelects() {
    const txTheme = $("#txTheme");
    if (txTheme) txTheme.innerHTML = THEMES.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");
    renderThemePickers();
  }
  function initThemeAndLayoutUi() {
    populateThemeSelects();
    bindAreaText();
    const btnText = $("#btnText");
    const menuText = $("#menuText");
    if (btnText && menuText) {
      btnText.onclick = (e) => {
        e.stopPropagation();
        menuText.classList.toggle("open");
      };
      menuText.onclick = (e) => e.stopPropagation();
    }
    $$("#menuText [data-tx]").forEach((b) => b.onclick = () => {
      const [k, d] = b.dataset.tx.split(":");
      let v = S.settings[k] + Number(d);
      if (k === "font_size") v = clamp(v, 12, 32);
      if (k === "line_height") v = +clamp(v, 1.2, 2.5).toFixed(1);
      if (k === "cue_gap") v = clamp(v, 0, 28);
      if (k === "cue_width") {
        if (!S.settings.cue_width) v = Number(d) < 0 ? 520 : 640;
        else v = v < 320 || v > 1400 ? 0 : v;
      }
      S.settings[k] = v;
      applyLayout();
      savePrefs();
    });
    const txFont = $("#txFont");
    if (txFont) txFont.onchange = (e) => {
      S.settings.font_family = e.target.value;
      applyLayout();
      savePrefs();
    };
    const txTools = $("#txTools");
    if (txTools) txTools.onchange = (e) => {
      S.settings.cue_tools = e.target.value;
      applyLayout();
      savePrefs();
    };
    const txTheme = $("#txTheme");
    if (txTheme) txTheme.onchange = (e) => {
      S.settings.theme = e.target.value;
      applyLook();
      api("settings", { settings: { theme: S.settings.theme } }).catch(() => {
      });
    };
    const btnTheme = $("#btnTheme");
    if (btnTheme) btnTheme.onclick = () => {
      S.settings.theme = S.settings.theme === "light" ? "dark" : "light";
      applyLook();
      api("settings", { settings: { theme: S.settings.theme } }).catch(() => {
      });
    };
    const btnLib = $("#btnLibrary");
    if (btnLib) btnLib.onclick = () => {
      S.settings.sidebar = !S.settings.sidebar;
      applyLayout();
      savePrefs();
    };
    const btnAiDock = $("#btnAiDock");
    if (btnAiDock) btnAiDock.onclick = () => {
      S.settings.ai_dock = S.settings.ai_dock === "side" ? "bottom" : "side";
      S.settings.ai_hidden = false;
      $("#stageMain")?.classList.remove("ai-max");
      applyLayout();
      savePrefs();
    };
    const btnAiMax = $("#btnAiMax");
    if (btnAiMax) btnAiMax.onclick = () => {
      const small = (S.settings.video_h || 0.55) < 0.25;
      savePrefs({ ai_hidden: false, ai_dock: "bottom", video_h: small ? 0.55 : 0.15 });
    };
    $$("[data-pane-hide]").forEach((b) => b.onclick = () => setPane(b.dataset.paneHide, true));
    $$("[data-pane-show]").forEach((b) => b.onclick = () => setPane(b.dataset.paneShow, false));
    const bindSplit = (barSel, row, moveFn) => {
      const bar = $(barSel);
      if (!bar) return;
      let dragging = false;
      const cls = row ? "dragging-row" : "dragging-col";
      bar.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        dragging = true;
        bar.classList.add("dragging");
        document.body.classList.add(cls);
        bar.setPointerCapture(e.pointerId);
      });
      bar.addEventListener("pointermove", (e) => {
        if (dragging) moveFn(e);
      });
      const end = () => {
        if (!dragging) return;
        dragging = false;
        bar.classList.remove("dragging");
        document.body.classList.remove(cls);
        savePrefs();
      };
      bar.addEventListener("pointerup", end);
      bar.addEventListener("pointercancel", end);
    };
    bindSplit("#libSplit", false, (e) => {
      const r = $("#workspace").getBoundingClientRect();
      S.settings.lib_w = Math.round(clamp(e.clientX - r.left, 200, 480));
      applyLayout();
    });
    bindSplit("#splitter", false, (e) => {
      const r = $("#stageMain").getBoundingClientRect();
      const reserve = S.settings.ai_dock === "side" && !S.settings.ai_hidden ? (S.settings.ai_w || 440) + 12 : 0;
      const w = Math.max(600, r.width - reserve);
      S.settings.split = +clamp((e.clientX - r.left) / w, 0.25, 0.78).toFixed(3);
      applyLayout();
    });
    bindSplit("#aiSplit", false, (e) => {
      const r = $("#stageMain").getBoundingClientRect();
      S.settings.ai_w = Math.round(clamp(r.right - e.clientX, 280, r.width * 0.65));
      applyLayout();
    });
    bindSplit("#vSplit", true, (e) => {
      const r = $("#left").getBoundingClientRect();
      S.settings.video_h = +clamp((e.clientY - r.top) / r.height, 0.2, 0.85).toFixed(3);
      applyLayout();
    });
    const optPrintSum = $("#optPrintTsSum");
    if (optPrintSum) optPrintSum.onchange = (e) => {
      S.settings.print_ts_summary = e.target.checked;
      savePrefs();
    };
    const optPrintSubs = $("#optPrintTsSubs");
    if (optPrintSubs) optPrintSubs.onchange = (e) => {
      S.settings.print_ts_subs = e.target.checked;
      savePrefs();
    };
  }

  // src/modules/jobs.ts
  var BG_ACTIVE = /* @__PURE__ */ new Set(["waiting", "running"]);
  var bridge = null;
  var bgTimer = null;
  var jobPushHooks = /* @__PURE__ */ new Map();
  function initJobs(b) {
    bridge = b;
    onEvent("job.progress", (data) => {
      if (!data || !data.id) return;
      const rec = S.activeJobs.get(data.id);
      if (rec) {
        rec.progress = data.progress ?? rec.progress;
        rec.message = data.message ?? rec.message;
        renderTaskCenter();
      }
      const h = jobPushHooks.get(data.id);
      h?.onProgress?.(data);
    });
    onEvent("job.items", (data) => {
      if (!data || !data.id) return;
      const h = jobPushHooks.get(data.id);
      h?.onItems?.(data);
    });
    onEvent("job.status", (data) => {
      if (!data || !data.id) return;
      const h = jobPushHooks.get(data.id);
      h?.onStatus?.(data);
    });
    onEvent("bgqueue.changed", (data) => {
      if (!data) return;
      applyBg(data.items || [], data.paused);
    });
    const jobCancel = $("#jobCancel");
    if (jobCancel) {
      jobCancel.onclick = () => {
        const id = S.job || [...S.detached.keys()][0];
        if (id) api("cancel", { id }).catch(() => {
        });
        S.cancelPipeline = true;
      };
    }
    const bgbar = $("#bgbar");
    if (bgbar) bgbar.onclick = (e) => {
      e.stopPropagation();
      bgMenu(e.clientX, e.clientY);
    };
    const bgResume = $("#bgResume");
    if (bgResume) {
      bgResume.onclick = async (e) => {
        e.stopPropagation();
        try {
          const r = await api("bg_resume", {});
          applyBg(r.items, r.paused);
          pollBg();
        } catch (err) {
          fail(err);
        }
      };
    }
  }
  async function runJob(id, label, { onItems, onDone, onError, onExtra, detachable = false, quiet = false } = {}) {
    const path = S.path;
    const title = S.doc && S.doc.title || "";
    S.job = id;
    S.jobInfo = { id, path, title, label, detachable };
    S.activeJobs.set(id, { id, path, title, label, progress: 0, message: label, status: "running" });
    bridge?.updateButtons();
    renderTaskCenter();
    const bar = $("#jobbar");
    bar.hidden = false;
    $("#jobText").textContent = label;
    $("#jobFill").style.width = "0%";
    const away = () => S.path !== path;
    let since = 0;
    let ok = false;
    let last = null;
    let wakeup = null;
    const triggerWake = () => {
      if (wakeup) {
        const fn = wakeup;
        wakeup = null;
        fn();
      }
    };
    jobPushHooks.set(id, {
      onProgress: (d) => {
        if (S.job === id || !S.job && [...S.detached.keys()][0] === id) {
          const pct = Math.round((d.progress || 0) * 100);
          $("#jobFill").style.width = pct + "%";
          $("#jobText").textContent = (away() ? `《${title}》` : "") + (d.message || label) + (d.progress > 0 && d.progress < 1 ? `　${pct}%` : "");
        }
      },
      onItems: () => triggerWake(),
      onStatus: () => triggerWake()
    });
    try {
      for (; ; ) {
        const { job } = await api("job", { id, since });
        since = job.total;
        last = job;
        const rec = S.activeJobs.get(id);
        if (rec) {
          rec.progress = job.progress;
          rec.message = job.message;
          rec.status = job.status;
        }
        if (!away() && !S.job && S.detached.has(id)) {
          S.detached.delete(id);
          S.job = id;
          S.jobInfo = { id, path, title, label, detachable };
          bridge?.updateButtons();
        }
        if (job.items.length && onItems && !away()) onItems(job.items);
        if (job.extra && onExtra && !away()) onExtra(job.extra);
        if (S.job === id || !S.job && [...S.detached.keys()][0] === id) {
          $("#jobFill").style.width = Math.round(job.progress * 100) + "%";
          $("#jobText").textContent = (away() ? `《${title}》` : "") + (job.message || label) + (job.progress > 0 && job.progress < 1 ? `　${Math.round(job.progress * 100)}%` : "");
        }
        renderTaskCenter();
        if (job.status === "done") {
          ok = true;
          if (onDone && !away()) onDone(job);
          break;
        }
        if (job.status === "error") {
          if (!away()) onError ? onError(job) : fail(new Error(job.error));
          break;
        }
        if (job.status === "cancelled") {
          if (!away()) {
            toast("已取消");
            if (onError) onError(job);
          }
          break;
        }
        const waitMs = hasRecentPush(3e3) ? 2500 : 500;
        await new Promise((r) => {
          wakeup = r;
          setTimeout(() => {
            if (wakeup === r) {
              wakeup = null;
              r();
            }
          }, waitMs);
        });
      }
    } catch (e) {
      fail(e);
    } finally {
      jobPushHooks.delete(id);
      S.activeJobs.delete(id);
      if (S.job === id) S.job = null;
      S.detached.delete(id);
      if (!S.job && !S.detached.size) bar.hidden = true;
      bridge?.updateButtons();
      renderTaskCenter();
    }
    if (detachable && away()) {
      if (!quiet && last) {
        const name = label.replace(/[…\s]+$/, "").replace(/中$/, "");
        const t = last.result && last.result.task;
        if (last.status === "cancelled") toast(`《${title}》：「${name}」已停止。已经做完的部分保存好了`);
        else if (last.status !== "done" || t && !t.success) toast(`《${title}》：「${name}」没有完成：${t && t.message || last.error || ""}`, { error: true, ms: 12e3 });
        else toast(`《${title}》：「${name}」在后台做完了，打开这节课就能看到`, { ms: 8e3 });
        bridge?.loadLibrary();
      }
      return false;
    }
    return ok;
  }
  var stageOf = (task, name) => (task && task.stages || []).find((s) => s.name === name) || {};
  async function runSteps(steps, label, { opts = {}, redo: redo2, onItems, onStart } = {}) {
    await window.flushSave();
    const path = S.path;
    const r = await api("steps", { path, steps, ...redo2 ? { redo: redo2 } : {}, ...opts });
    if (onStart) onStart(r.job);
    const res = { task: null, status: "error", error: "" };
    await runJob(r.job, label, {
      onItems,
      detachable: true,
      onDone: (job) => {
        res.task = job.result.task;
        res.status = "done";
      },
      onError: (job) => {
        res.status = job.status;
        res.error = job.error || "";
      }
    });
    if (S.path !== path) {
      res.status = "detached";
      return res;
    }
    await bridge?.reloadDoc();
    return res;
  }
  var bgOf = (path) => S.bg.find((x) => BG_ACTIVE.has(x.status) && (x.path || "").toLowerCase() === (path || "").toLowerCase());
  var bgPct = (x) => Math.round((x.progress || 0) * 100);
  function bgTag(it) {
    const b = bgOf(it.path);
    if (!b) return "";
    return b.status === "running" ? `<span class="tag bg" data-bg-pct title="${esc(b.message || "")}">整理中 ${bgPct(b)}%</span>` : '<span class="tag bg" title="排队中，前面的整理完就轮到它">排队中</span>';
  }
  async function bgAdd(body, want) {
    const r = await api("bg_add", body);
    if (want) S.bgWant[r.item.id] = want;
    applyBg(r.items, r.paused);
    if (r.paused) {
      toast("已加入后台整理队列（当前队列已暂停，点上方「继续整理」开始）", { ms: 5e3 });
    } else {
      pollBg();
    }
    return r.item;
  }
  function pollBg() {
    clearTimeout(bgTimer);
    if (S.bgPaused && !S.bg.some((x) => x.status === "running")) return;
    const delay = hasRecentPush(3500) ? 4e3 : 1500;
    bgTimer = setTimeout(async () => {
      try {
        const r = await api("bg_list");
        applyBg(r.items, r.paused);
      } catch (_) {
      }
      if (S.bg.some((x) => BG_ACTIVE.has(x.status)) && (!S.bgPaused || S.bg.some((x) => x.status === "running"))) {
        pollBg();
      }
    }, delay);
  }
  function applyBg(items, paused) {
    if (typeof paused === "boolean") S.bgPaused = paused;
    const was = new Map(S.bg.map((x) => [x.id, x.status]));
    const shape = (list2) => list2.filter((x) => BG_ACTIVE.has(x.status)).map((x) => x.id + x.status).join();
    const before = shape(S.bg);
    S.bg = items || [];
    if (shape(S.bg) !== before) {
      bridge?.loadLibrary ? void 0 : void 0;
      window.renderLibrary?.();
    } else {
      S.bg.filter((x) => x.status === "running").forEach((x) => {
        const el = $$("#libBody .lib-item").find((e) => (e.dataset.open || "").toLowerCase() === (x.path || "").toLowerCase());
        const tag2 = el && $("[data-bg-pct]", el);
        if (tag2) tag2.textContent = `整理中 ${bgPct(x)}%`;
      });
    }
    renderBgBar();
    renderTaskCenter();
    const ended = S.bg.filter((x) => BG_ACTIVE.has(was.get(x.id)) && !BG_ACTIVE.has(x.status));
    const stopped = ended.filter((x) => x.status === "cancelled");
    if (stopped.length > 1) {
      stopped.forEach((b) => delete S.bgWant[b.id]);
      if (!ended.some((x) => x.batch_stopped)) toast(`后台整理停下了 ${stopped.length} 节。已经做完的步骤都保存好了`);
      bridge?.loadLibrary();
      ended.filter((x) => x.status !== "cancelled").forEach(bgFinished);
    } else {
      ended.forEach(bgFinished);
    }
  }
  function renderBgBar() {
    const act = S.bg.filter((x) => BG_ACTIVE.has(x.status));
    const bar = $("#bgbar");
    bar.hidden = !act.length;
    if (!act.length) return;
    const run = act.find((x) => x.status === "running");
    const wait = act.filter((x) => x.status === "waiting").length;
    $("#bgFill").style.width = (run ? bgPct(run) : 0) + "%";
    const resumeBtn = $("#bgResume");
    if (S.bgPaused && !run) {
      $("#bgText").textContent = `已暂停后台整理（待整理 ${act.length} 节）`;
      if (resumeBtn) resumeBtn.hidden = false;
    } else if (S.bgPaused && run) {
      $("#bgText").textContent = `暂停中（等待《${run.title}》完成当前步 ${bgPct(run)}%` + (wait ? `，还排着 ${wait} 节` : "") + "）";
      if (resumeBtn) resumeBtn.hidden = false;
    } else {
      $("#bgText").textContent = (run ? `后台整理《${run.title}》${bgPct(run)}%　${run.message || ""}` : "后台整理：马上开始…") + (wait ? `　（还排着 ${wait} 节）` : "");
      if (resumeBtn) resumeBtn.hidden = true;
    }
  }
  function bgMenu(x, y) {
    const st = { waiting: "排队中", running: "正在整理", done: "整理完了", failed: "没有完成", cancelled: "已停止" };
    const act = S.bg.filter((b) => BG_ACTIVE.has(b.status));
    const SHOW = 10;
    const rows = [...act.slice(0, SHOW), ...S.bg.filter((b) => !BG_ACTIVE.has(b.status)).reverse().slice(0, 5)];
    const ctrl = act.length ? S.bgPaused ? '<button class="menu-item" data-bg-resume>继续整理（恢复后台队列）</button>' : '<button class="menu-item" data-bg-pause>暂停后台整理</button>' : "";
    showCtx(
      x,
      y,
      ctrl + (act.length > SHOW ? `<div class="menu-label">还排着 ${act.length} 节，下面是最前面的 ${SHOW} 节</div>
      <button class="menu-item danger" data-bg-all>全部停下（正在整理的做完手上这一步就停，已经做完的保留）</button>` : "") + rows.map((b) => `<div class="menu-label">《${esc(b.title)}》${st[b.status] || b.status}${b.status === "running" ? ` ${bgPct(b)}%` : ""}${b.error ? "：" + esc(b.error) : ""}</div>
      <button class="menu-item" data-bg-open="${esc(b.path)}">打开这节课</button>
      ${BG_ACTIVE.has(b.status) ? `<button class="menu-item danger" data-bg-stop="${esc(b.id)}">${b.status === "running" ? "停下（做完手上这一步就停，已经做完的保留）" : "不整理了（从队列里去掉）"}</button>` : ""}`).join("") + (rows.some((b) => !BG_ACTIVE.has(b.status)) ? '<button class="menu-item" data-bg-clear>清掉已经结束的记录</button>' : ""),
      (m) => {
        const rsm = $("[data-bg-resume]", m);
        if (rsm) rsm.onclick = async () => {
          hideCtx();
          try {
            const r = await api("bg_resume", {});
            applyBg(r.items, r.paused);
            pollBg();
          } catch (e) {
            fail(e);
          }
        };
        const pse = $("[data-bg-pause]", m);
        if (pse) pse.onclick = async () => {
          hideCtx();
          try {
            const r = await api("bg_pause", {});
            applyBg(r.items, r.paused);
          } catch (e) {
            fail(e);
          }
        };
        $$("[data-bg-open]", m).forEach((el) => el.onclick = () => {
          hideCtx();
          bridge?.openPath(el.dataset.bgOpen);
        });
        $$("[data-bg-stop]", m).forEach((el) => el.onclick = async () => {
          hideCtx();
          try {
            const r = await api("bg_cancel", { id: el.dataset.bgStop });
            applyBg(r.items, r.paused);
          } catch (e) {
            fail(e);
          }
        });
        const all = $("[data-bg-all]", m);
        if (all) all.onclick = async () => {
          hideCtx();
          try {
            const r = await api("bg_cancel", {});
            applyBg(r.items, r.paused);
          } catch (e) {
            fail(e);
          }
        };
        const c = $("[data-bg-clear]", m);
        if (c) c.onclick = async () => {
          hideCtx();
          try {
            const r = await api("bg_clear");
            applyBg(r.items, r.paused);
          } catch (e) {
            fail(e);
          }
        };
      }
    );
  }
  async function bgFinished(b) {
    const want = S.bgWant[b.id] || {};
    delete S.bgWant[b.id];
    const open = S.path && S.path.toLowerCase() === (b.path || "").toLowerCase();
    if (open && !S.job) {
      try {
        await bridge?.reloadDoc();
        bridge?.renderDoc();
      } catch (e) {
        fail(e);
      }
    }
    bridge?.loadLibrary();
    const t = b.task || {};
    if (b.status === "done") {
      if (want.clip) {
        if (open && !S.job) {
          await bridge?.doClip();
        } else {
          toast(`《${b.title}》后台整理完了，打开再点「剪藏」就行`, {
            ms: 8e3,
            action: { label: "打开", run: () => bridge?.openPath(b.path) }
          });
        }
      }
      if (want.terms && open && !S.job && S.doc?.terms_pending && (S.doc.terms_pending.terms.length || S.doc.terms_pending.errors.length)) {
        bridge?.openTerms();
      }
      if (!want.clip) {
        toast(`《${b.title}》后台整理完了`, {
          ms: 6e3,
          action: open ? void 0 : { label: "打开", run: () => bridge?.openPath(b.path) }
        });
      }
    } else if (b.status === "failed") {
      toast(`《${b.title}》后台整理没做完：${b.error || t && t.message || ""}。已经做完的步骤保存好了`, { error: true, ms: 12e3 });
    } else if (b.status === "cancelled" && !b.batch_stopped) {
      toast(`《${b.title}》后台整理停下了。已经做完的步骤都保存好了`);
    }
  }

  // src/modules/shotedit.ts
  var SE_LH = 1.3;
  var SE_WIDTHS = [["细", 2], ["默认", 3], ["中", 5], ["粗", 8], ["特粗", 12]];
  var SE_SIZES = [["小号", 16], ["中号", 24], ["大号", 36], ["特大", 52]];
  var SE_COLORS = ["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00a2ff", "#5856d6", "#ff2d92", "#000000", "#ffffff", "#8e8e93"];
  var SE_SHAPES = ["arrow", "line", "ellipse", "rect", "fill"];
  var SE_UNDO_MAX = 100;
  var SE = {
    tool: "",
    color: "#ff3b30",
    width: 5,
    size: 24,
    crop: [0, 0, 1, 1],
    flip: false,
    items: [],
    undo: [],
    redo: [],
    sel: -1,
    edit: null,
    draw: null,
    img: null,
    W: 0,
    H: 0,
    scale: 1,
    zoom: 1,
    panX: 0,
    panY: 0,
    t: 0,
    resolve: null,
    escAt: 0,
    seq: 0
  };
  var eraseLayer = null;
  var spaceDown = false;
  function marksKey(m) {
    if (!m) return "";
    const s = JSON.stringify(m);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }
  var seK = () => Math.max(0.6, SE.W / 1280);
  var seLineW = () => +(SE.width * seK()).toFixed(1);
  var seEraseW = () => +(Math.max(12, SE.width * 4) * seK()).toFixed(1);
  var seTextS = () => +(SE.size * seK()).toFixed(1);
  var seFull = (c) => c[0] <= 1e-3 && c[1] <= 1e-3 && c[2] >= 0.999 && c[3] >= 0.999;
  var seCropOrNull = () => seFull(SE.crop) ? null : SE.crop.map((x) => Math.round(x * 1e4) / 1e4);
  var seMarks = () => SE.items.length || SE.flip ? Object.assign({ wh: [SE.W, SE.H], items: JSON.parse(JSON.stringify(SE.items)) }, SE.flip ? { flip: true } : {}) : null;
  var seSnap = () => JSON.stringify({ items: SE.items, crop: SE.crop, flip: SE.flip });
  function seRestore(s) {
    const o = JSON.parse(s);
    SE.items = o.items;
    SE.crop = o.crop;
    SE.flip = o.flip;
    SE.sel = -1;
  }
  function seCommit(snap) {
    SE.undo.push(snap);
    if (SE.undo.length > SE_UNDO_MAX) SE.undo.shift();
    SE.redo = [];
    seSyncBar();
  }
  function seInfo(text2, bad = false) {
    const el = $("#seInfo");
    if (!el) return;
    el.textContent = text2 || "";
    el.title = text2 || "";
    el.classList.toggle("bad", !!bad);
  }
  function sePrefs(save2) {
    try {
      if (save2) {
        localStorage.setItem("mr-shotedit", JSON.stringify({
          tool: SE.tool === "crop" ? "" : SE.tool,
          color: SE.color,
          width: SE.width,
          size: SE.size
        }));
      } else {
        Object.assign(SE, JSON.parse(localStorage.getItem("mr-shotedit") || "{}"));
      }
    } catch (_) {
    }
  }
  function ensureBaseCanvas() {
    let base = $("#seBaseCanvas");
    if (!base) {
      base = document.createElement("canvas");
      base.id = "seBaseCanvas";
      const cv = $("#seCanvas");
      if (cv && cv.parentElement) cv.parentElement.insertBefore(base, cv);
    }
    return base;
  }
  function applyStageTransform() {
    const stage = $("#seStage");
    if (!stage) return;
    if (SE.zoom === 1 && SE.panX === 0 && SE.panY === 0) {
      stage.style.transform = "";
    } else {
      stage.style.transform = `translate(${SE.panX}px, ${SE.panY}px) scale(${SE.zoom})`;
    }
  }
  function openShotEdit(t, edit2) {
    return new Promise((resolve) => {
      const dlg = $("#dlgShotEdit");
      spaceDown = false;
      sePrefs(false);
      const marks = edit2 && edit2.marks;
      Object.assign(SE, {
        t,
        resolve,
        crop: edit2 && edit2.crop ? edit2.crop.slice() : [0, 0, 1, 1],
        flip: !!(marks && marks.flip),
        items: marks ? JSON.parse(JSON.stringify(marks.items || [])) : [],
        undo: [],
        redo: [],
        sel: -1,
        edit: null,
        draw: null,
        img: null,
        W: 0,
        H: 0,
        zoom: 1,
        panX: 0,
        panY: 0
      });
      $("#seText").hidden = true;
      $("#sePop").hidden = true;
      seInfo("正在取截图…");
      seSyncBar();
      applyStageTransform();
      const base = ensureBaseCanvas();
      const cv = $("#seCanvas");
      base.width = cv.width = 320;
      base.height = cv.height = 180;
      base.style.width = cv.style.width = "320px";
      base.style.height = cv.style.height = "180px";
      const seq = SE.seq = (SE.seq || 0) + 1;
      const img = new Image();
      img.onload = () => {
        if (SE.seq !== seq || SE.resolve !== resolve) return;
        SE.img = img;
        SE.W = img.naturalWidth;
        SE.H = img.naturalHeight;
        if (marks && marks.wh && (marks.wh[0] !== SE.W || marks.wh[1] !== SE.H)) {
          const kx = SE.W / marks.wh[0];
          const ky = SE.H / marks.wh[1];
          SE.items.forEach((it) => {
            if (it.k === "text") {
              it.x *= kx;
              it.y *= ky;
              it.s *= (kx + ky) / 2;
            } else {
              it.p = it.p.map(([x, y]) => [x * kx, y * ky]);
              it.w *= (kx + ky) / 2;
            }
          });
        }
        seInfo("");
        seLayout();
        seRenderBase();
        seRender();
      };
      img.onerror = () => {
        if (SE.seq === seq && SE.resolve === resolve) seInfo("截图取不到", true);
      };
      window.frameUrl(t, false).then((u) => {
        if (SE.seq !== seq || SE.resolve !== resolve) return;
        if (u) img.src = u;
        else seInfo("截图取不到", true);
      });
      dlg.showModal();
    });
  }
  async function seClose(ok) {
    const dlg = $("#dlgShotEdit");
    seFinishText(true);
    if (!ok && SE.undo.length && !await showConfirm("放弃这次的修改？", { okText: "放弃", danger: true })) return;
    const res = ok ? { crop: seCropOrNull(), marks: seMarks() } : null;
    $("#sePop").hidden = true;
    if (dlg.open) dlg.close();
    const r = SE.resolve;
    SE.resolve = null;
    SE.img = null;
    SE.draw = null;
    spaceDown = false;
    const base = $("#seBaseCanvas");
    const cv = $("#seCanvas");
    if (base) {
      base.width = 0;
      base.height = 0;
    }
    if (cv) {
      cv.width = 0;
      cv.height = 0;
    }
    if (eraseLayer) {
      eraseLayer.width = 0;
      eraseLayer.height = 0;
    }
    sePrefs(true);
    if (r) r(res);
  }
  function seLayout() {
    const dlg = $("#dlgShotEdit");
    const base = ensureBaseCanvas();
    const cv = $("#seCanvas");
    if (!SE.W) return;
    const footH = $(".se-foot", dlg).offsetHeight;
    const availW = Math.max(200, window.innerWidth * 0.98 - 40);
    const availH = Math.max(150, window.innerHeight * 0.98 - footH - 50);
    SE.scale = Math.min(availW / SE.W, availH / SE.H, 2.5);
    base.width = cv.width = SE.W;
    base.height = cv.height = SE.H;
    const sw = Math.round(SE.W * SE.scale) + "px";
    const sh = Math.round(SE.H * SE.scale) + "px";
    base.style.width = cv.style.width = sw;
    base.style.height = cv.style.height = sh;
    seBoxDraw();
  }
  function seBoxDraw() {
    const [l, t, r, b] = SE.crop;
    const box = $("#seBox");
    Object.assign(box.style, {
      left: l * 100 + "%",
      top: t * 100 + "%",
      width: (r - l) * 100 + "%",
      height: (b - t) * 100 + "%"
    });
    box.classList.toggle("full", seFull(SE.crop));
  }
  var seFont = (s) => `${s}px "Microsoft YaHei", sans-serif`;
  function seAscent(ctx, s) {
    ctx.font = seFont(s);
    const m = ctx.measureText("国Ag");
    return m.fontBoundingBoxAscent || s * 1.06;
  }
  function seDrawShape(c, it) {
    const p = it.p;
    if (!p || !p.length) return;
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = it.w;
    c.strokeStyle = c.fillStyle = it.c || "#000";
    if (it.k === "erase") c.globalCompositeOperation = "destination-out";
    if (it.k === "pen" || it.k === "erase") {
      c.beginPath();
      if (p.length === 1) {
        c.arc(p[0][0], p[0][1], it.w / 2, 0, Math.PI * 2);
        c.fill();
      } else {
        c.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]);
        c.stroke();
      }
    } else {
      const [a, b] = [p[0], p[p.length - 1]];
      const x = Math.min(a[0], b[0]);
      const y = Math.min(a[1], b[1]);
      const w = Math.abs(b[0] - a[0]);
      const h = Math.abs(b[1] - a[1]);
      c.beginPath();
      if (it.k === "line" || it.k === "arrow") {
        c.moveTo(a[0], a[1]);
        c.lineTo(b[0], b[1]);
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        if (it.k === "arrow" && dx * dx + dy * dy >= 16) {
          const ang = Math.atan2(dy, dx);
          const L = Math.max(it.w * 4, 12);
          for (const s of [-0.55, 0.55]) {
            c.moveTo(b[0], b[1]);
            c.lineTo(b[0] - L * Math.cos(ang + s), b[1] - L * Math.sin(ang + s));
          }
        }
        c.stroke();
      } else if (it.k === "ellipse") {
        c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        c.stroke();
      } else if (it.k === "rect") {
        c.lineJoin = "miter";
        c.strokeRect(x, y, w, h);
      } else if (it.k === "fill") {
        c.fillRect(x, y, w, h);
      }
    }
    c.restore();
  }
  function seDrawText(ctx, it) {
    ctx.save();
    const asc = seAscent(ctx, it.s);
    ctx.fillStyle = it.c;
    ctx.textBaseline = "alphabetic";
    it.t.split("\n").forEach((ln, n) => ctx.fillText(ln, it.x, it.y + asc + n * it.s * SE_LH));
    ctx.restore();
  }
  function seTextBox(it) {
    if (!it || typeof it.t !== "string") return [0, 0, 0, 0];
    const ctx = $("#seCanvas").getContext("2d");
    const lines = it.t.split("\n");
    ctx.save();
    ctx.font = seFont(it.s);
    const w = Math.max(it.s * 0.5, ...lines.map((l) => ctx.measureText(l).width));
    ctx.restore();
    return [it.x, it.y, it.x + w, it.y + lines.length * it.s * SE_LH];
  }
  function seShapeBox(it) {
    const p = it.p;
    if (!p || !p.length) return null;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const [x, y] of p) {
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      if (y > b) b = y;
    }
    const pad = Math.max(4, (it.w || 3) / 2);
    return [l - pad, t - pad, r + pad, b + pad];
  }
  function seHitItem(p) {
    const m = 6 / (SE.scale * SE.zoom);
    for (let i = SE.items.length - 1; i >= 0; i--) {
      const it = SE.items[i];
      if (it.k === "erase") continue;
      const box = it.k === "text" ? seTextBox(it) : seShapeBox(it);
      if (!box) continue;
      if (p[0] >= box[0] - m && p[0] <= box[2] + m && p[1] >= box[1] - m && p[1] <= box[3] + m) {
        return i;
      }
    }
    return -1;
  }
  function seRenderBase() {
    if (!SE.img) return;
    const base = ensureBaseCanvas();
    const ctx = base.getContext("2d");
    ctx.clearRect(0, 0, SE.W, SE.H);
    ctx.save();
    if (SE.flip) {
      ctx.translate(SE.W, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(SE.img, 0, 0, SE.W, SE.H);
    ctx.restore();
  }
  function seRender() {
    const cv = $("#seCanvas");
    const ctx = cv.getContext("2d");
    const W = SE.W;
    const H = SE.H;
    if (!SE.img || !W || !H) return;
    ctx.clearRect(0, 0, W, H);
    if (!eraseLayer) eraseLayer = document.createElement("canvas");
    if (eraseLayer.width !== W || eraseLayer.height !== H) {
      eraseLayer.width = W;
      eraseLayer.height = H;
    }
    const lc = eraseLayer.getContext("2d");
    lc.clearRect(0, 0, W, H);
    SE.items.forEach((it) => {
      if (it.k !== "text") seDrawShape(lc, it);
    });
    if (SE.draw && SE.draw.item) seDrawShape(lc, SE.draw.item);
    ctx.drawImage(eraseLayer, 0, 0);
    SE.items.forEach((it, i) => {
      if (it.k === "text" && !(SE.edit && SE.edit.i === i)) seDrawText(ctx, it);
    });
    const sel = SE.items[SE.sel];
    if (sel && !SE.edit) {
      const box = sel.k === "text" ? seTextBox(sel) : seShapeBox(sel);
      if (box) {
        const [l, t, r, b] = box;
        const m = 3 / (SE.scale * SE.zoom);
        ctx.save();
        ctx.strokeStyle = "#2da9ff";
        ctx.lineWidth = 1.2 / (SE.scale * SE.zoom);
        ctx.setLineDash([4 / (SE.scale * SE.zoom), 3 / (SE.scale * SE.zoom)]);
        ctx.strokeRect(l - m, t - m, r - l + 2 * m, b - t + 2 * m);
        ctx.restore();
      }
    }
    seBoxDraw();
  }
  function seHitText(p) {
    const m = 4 / (SE.scale * SE.zoom);
    for (let i = SE.items.length - 1; i >= 0; i--) {
      const it = SE.items[i];
      if (it.k !== "text") continue;
      const [l, t, r, b] = seTextBox(it);
      if (p[0] >= l - m && p[0] <= r + m && p[1] >= t - m && p[1] <= b + m) return i;
    }
    return -1;
  }
  function seStyleTa() {
    const ta = $("#seText");
    const it = SE.edit.it;
    const sc = SE.scale;
    Object.assign(ta.style, {
      left: it.x * sc - 1 + "px",
      top: it.y * sc - 1 + "px",
      fontSize: it.s * sc + "px",
      color: it.c
    });
    ta.style.width = "1px";
    ta.style.width = ta.scrollWidth + it.s * sc * 0.6 + "px";
    ta.style.height = "1px";
    ta.style.height = ta.scrollHeight + "px";
  }
  function seBeginText(i, p) {
    const s = seTextS();
    const it = i != null ? SE.items[i] : { k: "text", c: SE.color, s, x: p[0], y: p[1] - s * SE_LH / 2, t: "" };
    SE.edit = { i, it: Object.assign({}, it), snap: seSnap() };
    SE.sel = -1;
    const ta = $("#seText");
    ta.hidden = false;
    ta.value = it.t;
    seStyleTa();
    seRender();
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function seFinishText(commit) {
    const e = SE.edit;
    if (!e) return;
    SE.edit = null;
    const ta = $("#seText");
    const t = ta.value.replace(/\s+$/, "");
    ta.hidden = true;
    if (commit) {
      if (e.i == null) {
        if (t.trim()) {
          seCommit(e.snap);
          SE.items.push(Object.assign(e.it, { t }));
          SE.sel = SE.items.length - 1;
        }
      } else if (!t.trim()) {
        seCommit(e.snap);
        SE.items.splice(e.i, 1);
        SE.sel = -1;
      } else if (t !== SE.items[e.i].t) {
        seCommit(e.snap);
        SE.items[e.i].t = t;
        SE.sel = e.i;
      } else {
        SE.sel = e.i;
      }
    }
    seRender();
  }
  function seEraseTexts(a, b, w) {
    const m = w / 2;
    const l = Math.min(a[0], b[0]) - m;
    const r = Math.max(a[0], b[0]) + m;
    const t = Math.min(a[1], b[1]) - m;
    const bt = Math.max(a[1], b[1]) + m;
    const before = SE.items.length;
    SE.items = SE.items.filter((it) => {
      if (it.k !== "text") return true;
      const [x0, y0, x1, y1] = seTextBox(it);
      return x1 < l || x0 > r || y1 < t || y0 > bt;
    });
    if (SE.items.length !== before) SE.sel = -1;
  }
  function seSyncBar() {
    $$("#seBar [data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === SE.tool));
    const stage = $("#seStage");
    if (stage) stage.dataset.tool = SE.tool;
    const uBtn = $('#seBar [data-act="undo"]');
    const rBtn = $('#seBar [data-act="redo"]');
    if (uBtn) uBtn.disabled = !SE.undo.length;
    if (rBtn) rBtn.disabled = !SE.redo.length;
    const sw = $("#seSwatch");
    if (sw) sw.style.background = SE.color;
    const wl = SE_WIDTHS.find((x) => x[1] === SE.width);
    const sl = SE_SIZES.find((x) => x[1] === SE.size);
    const wBtn = $('#seBar [data-menu="width"]');
    const sBtn = $('#seBar [data-menu="size"]');
    if (wBtn) wBtn.title = `线条粗细（现在：${wl ? wl[0] : SE.width}）`;
    if (sBtn) sBtn.title = `文字大小（现在：${sl ? sl[0] : SE.size}）`;
  }
  function seUndo() {
    seFinishText(true);
    if (!SE.undo.length) return;
    SE.redo.push(seSnap());
    seRestore(SE.undo.pop());
    seSyncBar();
    seRenderBase();
    seRender();
  }
  function seRedo() {
    seFinishText(true);
    if (!SE.redo.length) return;
    SE.undo.push(seSnap());
    seRestore(SE.redo.pop());
    seSyncBar();
    seRenderBase();
    seRender();
  }
  function seClear() {
    seFinishText(true);
    if (!SE.items.length) return seInfo("还没有画任何东西");
    seCommit(seSnap());
    SE.items = [];
    SE.sel = -1;
    seRender();
    seInfo("已清除全部标注（Ctrl+Z 可以撤销）");
  }
  function seMirror() {
    seFinishText(true);
    seCommit(seSnap());
    const W = SE.W;
    SE.items.forEach((it) => {
      if (it.k === "text") {
        const [l2, , r2] = seTextBox(it);
        it.x = +(W - it.x - (r2 - l2)).toFixed(1);
      } else {
        it.p = it.p.map(([x, y]) => [+(W - x).toFixed(1), y]);
      }
    });
    const [l, t, r, b] = SE.crop;
    SE.crop = [1 - r, t, 1 - l, b];
    SE.flip = !SE.flip;
    seRenderBase();
    seRender();
  }
  function seReset() {
    seFinishText(true);
    SE.zoom = 1;
    SE.panX = 0;
    SE.panY = 0;
    applyStageTransform();
    if (!SE.items.length && !SE.flip && seFull(SE.crop)) return seInfo("现在就是原图");
    seCommit(seSnap());
    SE.items = [];
    SE.flip = false;
    SE.crop = [0, 0, 1, 1];
    SE.sel = -1;
    seRenderBase();
    seRender();
    seInfo("已恢复原图（Ctrl+Z 可以撤销）");
  }
  async function seTranslate(btn) {
    seFinishText(true);
    if (!SE.img || btn.disabled) return;
    btn.disabled = true;
    btn.classList.add("busy");
    seInfo("正在认字、翻译…");
    const resolve = SE.resolve;
    try {
      const r = await api("shot_translate", { path: S.path, t: SE.t, flip: SE.flip, crop: seCropOrNull(), wh: [SE.W, SE.H] });
      if (SE.resolve !== resolve) return;
      seCommit(seSnap());
      SE.items.push(...r.items);
      SE.sel = -1;
      seRender();
      seInfo(`已翻译 ${r.blocks} 段（${r.service}）：译文可以拖动、单击修改，Ctrl+Z 撤销`);
    } catch (e) {
      if (SE.resolve === resolve) seInfo(e.message || String(e), true);
    } finally {
      btn.disabled = false;
      btn.classList.remove("busy");
    }
  }
  async function seExport(kind) {
    seFinishText(true);
    if (!SE.img) return;
    const body = { path: S.path, t: SE.t, crop: seCropOrNull(), marks: seMarks() };
    try {
      if (kind === "copy") {
        seInfo("正在复制…");
        await api("shot_copy", body);
        seInfo("已复制到剪贴板，可以直接粘贴到微信、Word、Obsidian");
      } else {
        const r = await api("shot_save", Object.assign(body, { name: `${S.doc && S.doc.title || "截图"}_${fmt(SE.t).replace(/:/g, "-")}` }));
        if (r.path) seInfo("已保存：" + r.path);
      }
    } catch (e) {
      seInfo(e.message || String(e), true);
    }
  }
  function sePop(btn, kind) {
    const pop = $("#sePop");
    if (!pop.hidden && pop.dataset.kind === kind) {
      pop.hidden = true;
      return;
    }
    const sel = SE.items[SE.sel];
    const selText = sel && sel.k === "text";
    const selShape = sel && sel.k !== "text" && sel.k !== "erase";
    let html3 = "";
    if (kind === "width") {
      html3 = SE_WIDTHS.map(([n, v]) => `<button data-v="${v}" class="${v === SE.width ? "on" : ""}"><svg width="28" height="12"><line x1="2" y1="6" x2="26" y2="6" stroke="currentColor" stroke-width="${Math.min(10, v)}" stroke-linecap="round"/></svg>${n} ${v}</button>`).join("") + (selShape ? "<label>选中的图形会一起改</label>" : "");
    } else if (kind === "size") {
      html3 = SE_SIZES.map(([n, v]) => `<button data-v="${v}" class="${v === SE.size ? "on" : ""}">${n} ${v}</button>`).join("") + (selText ? "<label>选中的文字会一起改</label>" : "");
    } else {
      html3 = `<div class="se-colors">${SE_COLORS.map((c) => `<button data-c="${c}" class="${c === SE.color ? "on" : ""}" style="background:${c}" title="${c}"></button>`).join("")}</div>
      <label>其他颜色 <input type="color" value="${SE.color}"></label>${selText || selShape ? "<label>选中的标注会一起改</label>" : ""}`;
    }
    pop.innerHTML = html3;
    pop.dataset.kind = kind;
    pop.hidden = false;
    const dr = $("#dlgShotEdit").getBoundingClientRect();
    const br2 = btn.getBoundingClientRect();
    pop.style.left = Math.max(4, Math.min(br2.left - dr.left, dr.width - pop.offsetWidth - 4)) + "px";
    pop.style.top = Math.max(4, br2.top - dr.top - pop.offsetHeight - 4) + "px";
    const applySelected = (k, v) => {
      const it = SE.items[SE.sel];
      if (!it || it[k] === v) return;
      if (it.k === "text" && (k === "c" || k === "s")) {
        seCommit(seSnap());
        it[k] = v;
        seRender();
      } else if (it.k !== "text" && it.k !== "erase" && (k === "c" || k === "w")) {
        seCommit(seSnap());
        it[k] = v;
        seRender();
      }
    };
    const pickColor = (c) => {
      SE.color = c;
      applySelected("c", c);
      seSyncBar();
      $$(".se-colors button", pop).forEach((b) => b.classList.toggle("on", b.dataset.c === c));
    };
    $$("[data-v]", pop).forEach((b) => b.onclick = () => {
      const v = +b.dataset.v;
      if (kind === "width") {
        SE.width = v;
        applySelected("w", +(v * seK()).toFixed(1));
      } else {
        SE.size = v;
        applySelected("s", +(v * seK()).toFixed(1));
      }
      pop.hidden = true;
      seSyncBar();
    });
    $$("[data-c]", pop).forEach((b) => b.onclick = () => {
      pickColor(b.dataset.c);
      pop.hidden = true;
    });
    const ci = $("input[type=color]", pop);
    if (ci) ci.onchange = () => pickColor(ci.value);
  }
  function seSetTool(t) {
    spaceDown = false;
    seFinishText(true);
    SE.tool = SE.tool === t ? "" : t;
    $("#sePop").hidden = true;
    seSyncBar();
    seRender();
  }
  function bindShotEditor() {
    const dlg = $("#dlgShotEdit");
    const wrap = $("#seWrap");
    const stage = $("#seStage");
    const cv = $("#seCanvas");
    const ta = $("#seText");
    if (!dlg || !wrap || !stage || !cv || !ta) return;
    ensureBaseCanvas();
    const MIN = 0.03;
    const pt = (e) => {
      const r = cv.getBoundingClientRect();
      return [
        +clamp((e.clientX - r.left) / r.width * SE.W, 0, SE.W).toFixed(1),
        +clamp((e.clientY - r.top) / r.height * SE.H, 0, SE.H).toFixed(1)
      ];
    };
    const pos = (e) => {
      const r = cv.getBoundingClientRect();
      return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)];
    };
    wrap.addEventListener("wheel", (e) => {
      if (!SE.img) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextZoom = +clamp(SE.zoom * factor, 0.25, 5).toFixed(3);
      if (nextZoom === SE.zoom) return;
      const wr = wrap.getBoundingClientRect();
      const cx = e.clientX - wr.left - wr.width / 2;
      const cy = e.clientY - wr.top - wr.height / 2;
      const ratio = nextZoom / SE.zoom;
      SE.panX = Math.round((SE.panX - cx) * ratio + cx);
      SE.panY = Math.round((SE.panY - cy) * ratio + cy);
      SE.zoom = nextZoom;
      if (Math.abs(SE.zoom - 1) < 0.04) {
        SE.zoom = 1;
        SE.panX = 0;
        SE.panY = 0;
      }
      applyStageTransform();
      seRender();
      seInfo(SE.zoom === 1 ? "" : `缩放 ${Math.round(SE.zoom * 100)}%（双指/滚轮缩放，中键或空格拖拽平移）`);
    }, { passive: false });
    $("#seBar").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      if (b.dataset.tool) return seSetTool(b.dataset.tool);
      if (b.dataset.menu) {
        e.stopPropagation();
        seFinishText(true);
        return sePop(b, b.dataset.menu);
      }
      $("#sePop").hidden = true;
      const actMap = {
        mirror: seMirror,
        undo: seUndo,
        redo: seRedo,
        clear: seClear,
        translate: () => seTranslate(b),
        copy: () => seExport("copy"),
        save: () => seExport("save")
      };
      actMap[b.dataset.act]?.();
    });
    dlg.addEventListener("pointerdown", (e) => {
      if (!e.target.closest("#sePop, [data-menu]")) $("#sePop").hidden = true;
    });
    stage.addEventListener("contextmenu", (e) => e.preventDefault());
    stage.addEventListener("pointerdown", (e) => {
      if (!SE.img || e.target === ta) return;
      if (e.button === 1 || e.button === 0 && spaceDown && SE.zoom !== 1) {
        e.preventDefault();
        try {
          stage.setPointerCapture(e.pointerId);
        } catch (_) {
        }
        SE.draw = { kind: "pan", x0: e.clientX, y0: e.clientY, panX0: SE.panX, panY0: SE.panY };
        return;
      }
      if (e.button === 2) {
        e.preventDefault();
        SE.draw = null;
        (e.ctrlKey ? seRedo : seUndo)();
        return;
      }
      if (e.button !== 0) return;
      e.preventDefault();
      if (SE.edit) {
        seFinishText(true);
        return;
      }
      try {
        stage.setPointerCapture(e.pointerId);
      } catch (_) {
      }
      const p = pt(e);
      if (SE.tool === "crop") {
        const full = SE.crop[2] - SE.crop[0] > 0.98 && SE.crop[3] - SE.crop[1] > 0.98;
        SE.draw = {
          kind: "crop",
          h: e.target.dataset.h || (e.target.closest("#seBox") && !full ? "move" : "new"),
          p: pos(e),
          c: SE.crop.slice(),
          snap: seSnap()
        };
        return;
      }
      if (SE.tool === "text" || !SE.tool) {
        const ti = seHitText(p);
        if (ti >= 0) {
          SE.sel = ti;
          SE.draw = { kind: "textdrag", i: ti, p0: p, start: [SE.items[ti].x, SE.items[ti].y], moved: false, snap: seSnap() };
          seRender();
          return;
        }
        if (!SE.tool) {
          const si = seHitItem(p);
          if (si >= 0) {
            SE.sel = si;
            const origP = JSON.parse(JSON.stringify(SE.items[si].p || []));
            SE.draw = { kind: "shapedrag", i: si, p0: p, origP, moved: false, snap: seSnap() };
            seRender();
            return;
          }
        }
        if (SE.sel >= 0) {
          SE.sel = -1;
          seRender();
        }
        if (SE.tool === "text") seBeginText(null, p);
        return;
      }
      SE.sel = -1;
      if (SE.tool === "pen" || SE.tool === "erase") {
        const item = SE.tool === "pen" ? { k: "pen", c: SE.color, w: seLineW(), p: [p] } : { k: "erase", w: seEraseW(), p: [p] };
        SE.draw = { kind: "stroke", item, snap: seSnap() };
        if (item.k === "erase") seEraseTexts(p, p, item.w);
      } else if (SE_SHAPES.includes(SE.tool)) {
        SE.draw = { kind: "shape", item: { k: SE.tool, c: SE.color, w: seLineW(), p: [p, p] }, snap: seSnap() };
      }
      seRender();
    });
    stage.addEventListener("pointermove", (e) => {
      const d = SE.draw;
      if (!d) {
        if (SE.img && (!SE.tool || SE.tool === "text")) {
          stage.classList.toggle("over-text", seHitText(pt(e)) >= 0);
        }
        return;
      }
      if (d.kind === "pan") {
        SE.panX = Math.round(d.panX0 + (e.clientX - d.x0));
        SE.panY = Math.round(d.panY0 + (e.clientY - d.y0));
        applyStageTransform();
        return;
      }
      if (d.kind === "crop") {
        const [x, y] = pos(e);
        const dx = x - d.p[0];
        const dy = y - d.p[1];
        let [l, t, r, b] = d.c;
        if (d.h === "new") SE.crop = [Math.min(d.p[0], x), Math.min(d.p[1], y), Math.max(d.p[0], x), Math.max(d.p[1], y)];
        else if (d.h === "move") {
          const w = r - l, h = b - t;
          l = clamp(l + dx, 0, 1 - w);
          t = clamp(t + dy, 0, 1 - h);
          SE.crop = [l, t, l + w, t + h];
        } else {
          if (d.h.includes("w")) l = clamp(l + dx, 0, r - MIN);
          if (d.h.includes("e")) r = clamp(r + dx, l + MIN, 1);
          if (d.h.includes("n")) t = clamp(t + dy, 0, b - MIN);
          if (d.h.includes("s")) b = clamp(b + dy, t + MIN, 1);
          SE.crop = [l, t, r, b];
        }
        return seBoxDraw();
      }
      const p = pt(e);
      if (d.kind === "textdrag") {
        const dx = p[0] - d.p0[0];
        const dy = p[1] - d.p0[1];
        if (!d.moved && Math.hypot(dx, dy) * SE.scale * SE.zoom < 3) return;
        d.moved = true;
        Object.assign(SE.items[d.i], { x: +(d.start[0] + dx).toFixed(1), y: +(d.start[1] + dy).toFixed(1) });
      } else if (d.kind === "shapedrag") {
        const dx = p[0] - d.p0[0];
        const dy = p[1] - d.p0[1];
        if (!d.moved && Math.hypot(dx, dy) * SE.scale * SE.zoom < 3) return;
        d.moved = true;
        SE.items[d.i].p = d.origP.map(([ox, oy]) => [+(ox + dx).toFixed(1), +(oy + dy).toFixed(1)]);
      } else if (d.kind === "stroke") {
        const pts = d.item.p;
        const last = pts[pts.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) * SE.scale * SE.zoom < 1.5) return;
        if (d.item.k === "erase") seEraseTexts(last, p, d.item.w);
        pts.push(p);
      } else if (d.kind === "shape") {
        d.item.p[1] = p;
      }
      seRender();
    });
    const end = (e) => {
      const d = SE.draw;
      if (!d) return;
      SE.draw = null;
      if (d.kind === "pan") return;
      if (d.kind === "crop") {
        const [l, t, r, b] = SE.crop;
        if (r - l < MIN || b - t < MIN) SE.crop = d.c;
        else if (SE.crop.join() !== d.c.join()) seCommit(d.snap);
        return seBoxDraw();
      }
      if (d.kind === "textdrag") {
        if (d.moved) seCommit(d.snap);
        else if (e.type === "pointerup") return seBeginText(d.i);
      } else if (d.kind === "shapedrag") {
        if (d.moved) seCommit(d.snap);
      } else if (d.kind === "stroke") {
        seCommit(d.snap);
        SE.items.push(d.item);
      } else if (d.kind === "shape") {
        const [a, b] = d.item.p;
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) * SE.scale * SE.zoom >= 3) {
          seCommit(d.snap);
          SE.items.push(d.item);
        }
      }
      seRender();
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    ta.addEventListener("input", () => {
      if (SE.edit) seStyleTa();
    });
    ta.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        seFinishText(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        SE.escAt = Date.now();
        seFinishText(false);
      }
    });
    ta.addEventListener("blur", () => {
      if (SE.edit) seFinishText(true);
    });
    dlg.addEventListener("keydown", (e) => {
      if (e.key === " ") spaceDown = true;
      if (e.target.closest("input")) return;
      e.stopPropagation();
      const ctrl = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (ctrl && k === "z" && !e.shiftKey) {
        e.preventDefault();
        seUndo();
      } else if (ctrl && (k === "y" || k === "z" && e.shiftKey)) {
        e.preventDefault();
        seRedo();
      } else if (e.key === "Delete") {
        e.preventDefault();
        const it = SE.items[SE.sel];
        if (it) {
          seCommit(seSnap());
          SE.items.splice(SE.sel, 1);
          SE.sel = -1;
          seRender();
        } else seClear();
      } else if (ctrl && k === "c") {
        e.preventDefault();
        seExport("copy");
      } else if (ctrl && k === "s") {
        e.preventDefault();
        seExport("save");
      }
    });
    dlg.addEventListener("keyup", (e) => {
      if (e.key === " ") spaceDown = false;
    });
    window.addEventListener("blur", () => {
      spaceDown = false;
    });
    dlg.addEventListener("cancel", (e) => {
      e.preventDefault();
      if (SE.edit || Date.now() - SE.escAt < 400) {
        seFinishText(false);
        return;
      }
      if (!$("#sePop").hidden) {
        $("#sePop").hidden = true;
        return;
      }
      seClose(false);
    });
    $("#seOk").onclick = () => seClose(true);
    $("#seCancel").onclick = () => seClose(false);
    $("#seReset").onclick = seReset;
    window.addEventListener("resize", () => {
      if (dlg.open && SE.img) {
        seLayout();
        seRenderBase();
        seRender();
        if (SE.edit) seStyleTa();
      }
    });
  }

  // src/modules/tts.ts
  var TTS = /* @__PURE__ */ (() => {
    const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
    const ENGINES = { edge: "Edge 在线朗读（推荐，声音自然）", baidu: "百度朗读（联网）", system: "系统声音（离线）" };
    const HL = {
      yellow: ["黄色", "rgba(255, 208, 0, .45)"],
      green: ["绿色", "rgba(46, 204, 113, .42)"],
      blue: ["蓝色", "rgba(64, 156, 255, .42)"],
      orange: ["橙色", "rgba(255, 140, 0, .45)"],
      purple: ["紫色", "rgba(170, 102, 255, .45)"]
    };
    const ENDERS = /[。！？!?；;…]/;
    const CLOSERS = /[”’」』）)】》〉"'\]]/;
    const SOFT = /[，,、：:—]/;
    const SPEAKABLE = /[\p{L}\p{N}]/u;
    const MAX = 80;
    const CACHE_LIMIT = 8;
    const PREFETCH = 4;
    const RESUME_FOLLOW = 6e3;
    const RETRY = [600, 1500];
    const BOTTOM_GAP = 60;
    const PROGRESS_KEY = "tts-progress";
    const PROGRESS_LIMIT = 200;
    const PROGRESS_DAYS = 180;
    const BLOCK = /^(P|LI|H[1-6]|TD|TH|BLOCKQUOTE|DIV|DT|DD|TR|UL|OL|TABLE|SECTION|BR|HR)$/;
    const SKIP = "a.tslink, a.cite, a.pglink, pre, img, svg, figure.shot-fig, button, script, style, .msg.user, .mentor-intro, .doubt-tag, .msg-actions, .tts-skip";
    const ICON = {
      prev: '<path d="M19 20L9 12l10-8z"/><path d="M5 19V5"/>',
      next: '<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>',
      play: '<path d="M7 4l13 8-13 8z"/>',
      pause: '<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>',
      again: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
      voice: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
      locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>',
      more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>'
    };
    const svg2 = (k) => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
    const cache = /* @__PURE__ */ new Map();
    let s = null;
    let token = 0;
    const pref = (k, d) => S.settings && S.settings[k] != null && S.settings[k] !== "" ? S.settings[k] : d;
    const engine = () => ENGINES[pref("tts_engine", "edge")] ? pref("tts_engine", "edge") : "edge";
    const rate = () => +pref("tts_rate", 1) || 1;
    const hasHighlight = () => !!(window.CSS && CSS.highlights && window.Highlight);
    const isTs = (n) => !!n && n.nodeType === 1 && n.matches("a.tslink, a.cite, a.pglink");
    function segments(root) {
      const out = [];
      let chars = [];
      const flush = () => {
        if (chars.length) out.push(...split(chars));
        chars = [];
      };
      const walk = (node) => {
        if (node.nodeType === 3) {
          const t = node.nodeValue || "";
          for (let k = 0; k < t.length; k++) chars.push([t[k], node, k]);
          return;
        }
        if (node.nodeType !== 1 || node.matches(SKIP) || node.hidden) return;
        const block2 = BLOCK.test(node.tagName);
        if (block2) flush();
        for (const c of node.childNodes) {
          if (c.nodeType === 3 && /^\s*[-–—~～至到]\s*$/.test(c.nodeValue || "") && isTs(c.previousSibling) && isTs(c.nextSibling)) continue;
          walk(c);
        }
        if (block2) flush();
      };
      walk(root);
      flush();
      return out;
    }
    function limit(piece) {
      const parts = [];
      while (piece.length > MAX) {
        let cut = -1;
        for (let k = MAX - 1; k >= MAX / 3; k--) {
          if (SOFT.test(piece[k][0]) || piece[k][0] === " ") {
            cut = k + 1;
            break;
          }
        }
        if (cut < 0) cut = MAX;
        parts.push(piece.slice(0, cut));
        piece = piece.slice(cut);
      }
      if (piece.length) parts.push(piece);
      return parts;
    }
    function split(chars) {
      const pieces = [];
      let cur = [];
      const close = () => {
        if (cur.length) pieces.push(cur);
        cur = [];
      };
      for (let k = 0; k < chars.length; k++) {
        cur.push(chars[k]);
        const ch = chars[k][0];
        const english = ch === "." && (k + 1 === chars.length || /\s/.test(chars[k + 1][0])) && /[A-Za-z]/.test((chars[k - 1] || [""])[0]);
        if (ENDERS.test(ch) || english) {
          while (k + 1 < chars.length && (CLOSERS.test(chars[k + 1][0]) || ENDERS.test(chars[k + 1][0]))) cur.push(chars[++k]);
          close();
        }
      }
      close();
      const res = [];
      for (const piece of pieces) {
        for (const part of limit(piece)) {
          let a = 0;
          let b = part.length;
          while (a < b && /[\s，]/.test(part[a][0])) a++;
          while (b > a && /[\s，]/.test(part[b - 1][0])) b--;
          const kept = part.slice(a, b);
          const text2 = kept.map((c) => c[0]).join("").replace(/\s+/g, " ");
          if (!SPEAKABLE.test(text2)) continue;
          res.push({ text: text2, a: [kept[0][1], kept[0][2]], b: [kept[kept.length - 1][1], kept[kept.length - 1][2] + 1] });
        }
      }
      return res;
    }
    function rangeOf(seg) {
      if (!seg || !seg.a[0].isConnected || !seg.b[0].isConnected) return null;
      const r = document.createRange();
      try {
        r.setStart(seg.a[0], seg.a[1]);
        r.setEnd(seg.b[0], seg.b[1]);
      } catch (_) {
        return null;
      }
      return r;
    }
    function source() {
      const w = window;
      if (S.view === "mentor") {
        if (w.R && w.R.mode === "round" && w.R.round) {
          return { root: $("#mentorMsgs"), pane: "round:" + w.R.round.id, name: "圆桌讨论", anchor: $(".mentor-head") };
        }
        if (w.R && w.R.mode === "topic" && w.R.topic) {
          return { root: $("#mentorMsgs"), pane: "topic:" + w.R.topic.topic.id, name: "主题蒸馏", anchor: $(".mentor-head") };
        }
        const cid = w.M && w.M.chat ? w.M.chat.id : "new";
        return { root: $("#mentorMsgs"), pane: "mentor:" + cid, name: "老师的回答", anchor: $(".mentor-head") };
      }
      if (S.mode === "book") {
        const i = S.bookSel ? S.bookSel.i : -1;
        return { root: $("#bkView"), pane: "book:" + i, name: i === -2 ? "全书总览" : "这一章", anchor: $("#bkView")?.previousElementSibling };
      }
      const tab = $(".ai-tabs .tab.active")?.dataset || {};
      if (tab.tab === "chat") return { root: $("#chatBox"), pane: "chat", name: "AI 对话" };
      return { root: $("#summaryBox"), pane: "summary", name: "课程重点" };
    }
    function loadProgress() {
      try {
        const all = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
        const cut = Date.now() - PROGRESS_DAYS * 864e5;
        const kept = Object.entries(all).filter(([, v]) => v && v.at > cut).sort((x, y) => y[1].at - x[1].at).slice(0, PROGRESS_LIMIT);
        return Object.fromEntries(kept);
      } catch (_) {
        return {};
      }
    }
    function saveProgress(done = false) {
      if (!s) return;
      try {
        const all = loadProgress();
        const seg = s.segs[s.i];
        all[s.key] = { i: s.i, t: seg ? seg.text.slice(0, 30) : "", d: !!done, at: Date.now() };
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
      } catch (_) {
      }
    }
    function resumeIndex(key, segs) {
      const p = loadProgress()[key];
      if (!p || p.d) return 0;
      let best = -1;
      segs.forEach((x, k) => {
        if (x.text.startsWith(p.t) && (best < 0 || Math.abs(k - p.i) < Math.abs(best - p.i))) best = k;
      });
      return best >= 0 ? best : Math.min(p.i, segs.length - 1);
    }
    function sourceFor(root) {
      const w = window;
      if (root === $("#bkSrcText") && typeof w.bookSrcSource === "function") return w.bookSrcSource();
      const src = source();
      return src.root === root ? src : null;
    }
    function start(mode, src = source()) {
      if (!src.root || !S.path && S.view !== "mentor") {
        toast("先打开一节课");
        return;
      }
      const segs = segments(src.root);
      if (!segs.length) {
        toast(`${src.name}里还没有可以朗读的文字`);
        return;
      }
      stop(true);
      const key = (S.view === "mentor" ? "" : S.path) + "|" + src.pane;
      let i = 0;
      if (typeof mode === "number") i = Math.max(0, Math.min(segs.length - 1, mode));
      else if (mode === "here") i = firstVisible(segs);
      else if (mode !== "start") i = resumeIndex(key, segs);
      s = { root: src.root, anchor: src.anchor, key, name: src.name, segs, i, state: "playing", follow: true, handScroll: 0, programmatic: 0, cleanup: [], onClose: src.onClose, src };
      const v = $("#video");
      if (v && !v.paused) v.pause();
      mount();
      listen();
      speak();
    }
    function firstVisible(segs) {
      const sc = scrollParent(segs[0].a[0].parentElement);
      const top = sc ? sc.getBoundingClientRect().top : 0;
      const k = segs.findIndex((x) => {
        const r = rangeOf(x);
        return r && r.getBoundingClientRect().bottom > top + 4;
      });
      return k < 0 ? 0 : k;
    }
    function toggle() {
      if (!s) {
        start();
        return;
      }
      if (s.state === "playing") {
        s.state = "paused";
        if (engine() === "system") {
          token++;
          speechSynthesis.cancel();
        } else if (s.audio) s.audio.pause();
        saveProgress();
        render();
      } else if (s.state === "ended") {
        s.i = 0;
        speak();
      } else if (s.pendingNext) {
        s.pendingNext = false;
        speak();
      } else if (engine() !== "system" && s.audio && s.audioI === s.i) {
        s.state = "playing";
        s.audio.play().catch(() => speak());
        render();
      } else {
        speak();
      }
    }
    function step(d) {
      if (!s) return;
      s.pendingNext = false;
      s.i = Math.max(0, Math.min(s.segs.length - 1, s.i + d));
      speak();
    }
    function stop(quiet = false) {
      token++;
      if (s) {
        saveProgress(s.state === "ended");
        s.cleanup.forEach((f) => f());
        if (s.bar) s.bar.remove();
      }
      stopAudio();
      try {
        speechSynthesis.cancel();
      } catch (_) {
      }
      if (hasHighlight()) CSS.highlights.delete("tts-speaking");
      for (const p of cache.values()) p.then((u) => URL.revokeObjectURL(u)).catch(() => {
      });
      cache.clear();
      s = null;
      if (!quiet) updateBtn();
    }
    function stopAudio() {
      if (s && s.audio) {
        s.audio.onended = s.audio.onerror = null;
        s.audio.pause();
        s.audio = null;
      }
    }
    function finish() {
      s.state = "ended";
      saveProgress(true);
      if (hasHighlight()) CSS.highlights.delete("tts-speaking");
      render();
    }
    function speak() {
      if (!s) return;
      const seg = s.segs[s.i];
      if (!seg) return finish();
      if (!rangeOf(seg)) {
        stop();
        toast("内容已经更新，朗读停止了");
        return;
      }
      const my = ++token;
      s.state = "playing";
      stopAudio();
      highlight();
      render();
      saveProgress();
      if (engine() === "system") speakSystem(seg, my);
      else {
        speakOnline(seg, my);
        prefetch();
      }
    }
    function next() {
      if (!s) return;
      if (!s.pendingNext) s.i++;
      s.pendingNext = false;
      speak();
    }
    async function speakOnline(seg, my) {
      const key = cacheKey(seg.text);
      let url;
      try {
        url = await fetchAudio(seg.text);
      } catch (e) {
        if (my !== token || !s) return;
        s.state = "paused";
        render();
        toast(`${engine() === "edge" ? "Edge 在线朗读" : "百度朗读"}这一句没取到声音（已自动重试 2 次），已暂停在这一句。（${e.message}）`, { error: true, ms: 12e3 });
        return;
      }
      if (my !== token || !s) return;
      s.playingKey = key;
      const a = new Audio(url);
      a.playbackRate = rate();
      s.audio = a;
      s.audioI = s.i;
      a.onended = () => {
        if (my === token) next();
      };
      a.onerror = () => {
        if (my === token) next();
      };
      a.play().catch((err) => {
        if (my !== token || !s) return;
        s.state = "paused";
        render();
        toast("朗读播放失败：" + (err && err.message || err || "未知错误"), { error: true, ms: 8e3 });
      });
    }
    function cacheKey(text2) {
      const voice = engine() === "edge" ? pref("tts_voice", "") : "";
      const voiceEn = engine() === "edge" ? pref("tts_voice_en", "") : "";
      return engine() + "|" + voice + "|" + voiceEn + "|" + text2;
    }
    function fetchAudio(text2) {
      const voice = engine() === "edge" ? pref("tts_voice", "") : "";
      const voiceEn = engine() === "edge" ? pref("tts_voice_en", "") : "";
      const key = engine() + "|" + voice + "|" + voiceEn + "|" + text2;
      if (cache.has(key)) {
        const hit = cache.get(key);
        cache.delete(key);
        cache.set(key, hit);
        return hit;
      }
      const eng = engine();
      const job = (async () => {
        let last;
        for (let k = 0; k <= RETRY.length; k++) {
          if (k) await sleep(RETRY[k - 1]);
          try {
            const r = await api("tts", { engine: eng, text: text2, voice, voice_en: voiceEn });
            const bin = atob(r.audio);
            const u8 = new Uint8Array(bin.length);
            for (let j = 0; j < bin.length; j++) u8[j] = bin.charCodeAt(j);
            return URL.createObjectURL(new Blob([u8], { type: r.mime || "audio/mpeg" }));
          } catch (e) {
            last = e;
          }
        }
        throw last;
      })();
      cache.set(key, job);
      job.catch(() => cache.delete(key));
      while (cache.size > CACHE_LIMIT) {
        let victim = null;
        for (const k of cache.keys()) {
          if (!s || s.playingKey !== k) {
            victim = k;
            break;
          }
        }
        if (!victim) break;
        const p = cache.get(victim);
        cache.delete(victim);
        p.then((u) => URL.revokeObjectURL(u)).catch(() => {
        });
      }
      return job;
    }
    function prefetch() {
      for (let k = 1; k <= PREFETCH; k++) {
        const x = s.segs[s.i + k];
        if (x) fetchAudio(x.text).catch(() => {
        });
      }
    }
    function sysVoice(english) {
      const all = speechSynthesis.getVoices();
      const want = pref("tts_sys_voice", "");
      if (english) return all.find((v) => /^en-US/i.test(v.lang)) || all.find((v) => /^en/i.test(v.lang)) || null;
      return all.find((v) => v.name === want) || all.find((v) => /^zh/i.test(v.lang)) || null;
    }
    const isEnglish = (t) => !/[\u3400-\u9fff]/.test(t) && /[A-Za-z]{2,}/.test(t);
    function speakSystem(seg, my) {
      if (!window.speechSynthesis) {
        s.state = "paused";
        render();
        toast("这台电脑没有系统朗读，请在「声音」里改用 Edge 在线朗读", { error: true });
        return;
      }
      const go = () => {
        if (my !== token || !s) return;
        const u = new SpeechSynthesisUtterance(seg.text);
        const en = isEnglish(seg.text);
        u.lang = en ? "en-US" : "zh-CN";
        u.rate = rate();
        const v = sysVoice(en);
        if (v) u.voice = v;
        u.onend = () => {
          if (my === token && s && s.state === "playing") next();
        };
        speechSynthesis.speak(u);
      };
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        speechSynthesis.cancel();
        setTimeout(go, 60);
      } else go();
    }
    function scrollParent(el) {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const st = getComputedStyle(n);
        if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 1) return n;
      }
      return null;
    }
    function highlight() {
      if (!s) return;
      if (!s.follow && s.handScroll && Date.now() - s.handScroll > RESUME_FOLLOW) s.follow = true;
      const r = rangeOf(s.segs[s.i]);
      if (!r) return;
      document.documentElement.style.setProperty("--tts-hl", (HL[pref("tts_hl", "yellow")] || HL.yellow)[1]);
      if (hasHighlight()) {
        const H = window.Highlight;
        CSS.highlights.set("tts-speaking", new H(r));
      }
      if (s.follow) reveal(r);
    }
    function reveal(r) {
      const sc = scrollParent(r.startContainer.parentElement);
      if (!sc) return;
      const rect = r.getBoundingClientRect();
      const box = sc.getBoundingClientRect();
      if (s.src.pane === "summary" && sc === s.root) {
        const below = rangeOf(s.segs[Math.min(s.i + 3, s.segs.length - 1)]);
        if (rect.top >= box.top && below && below.getBoundingClientRect().bottom <= box.bottom) return;
        const top = rangeOf(s.segs[Math.max(0, s.i - 2)]) || r;
        s.programmatic = Date.now();
        sc.scrollTo({ top: sc.scrollTop + top.getBoundingClientRect().top - box.top - 4, behavior: "smooth" });
        return;
      }
      if (rect.top >= box.top + 40 && rect.bottom <= box.bottom - BOTTOM_GAP) return;
      s.programmatic = Date.now();
      sc.scrollBy({ top: rect.top - box.top - box.height / 3, behavior: "smooth" });
    }
    function beforeSummaryRender(root) {
      if (!s || s.root !== root) return null;
      const seg = s.segs[s.i];
      const range = rangeOf(seg);
      const sc = range && scrollParent(range.startContainer.parentElement);
      return {
        key: s.key,
        root,
        segs: s.segs,
        index: s.i,
        text: seg && seg.text,
        sc: sc || root,
        top: range && !root.hidden ? range.getBoundingClientRect().top : null,
        scrollTop: (sc || root).scrollTop,
        follow: s.follow,
        state: s.state,
        pendingNext: s.pendingNext
      };
    }
    function pauseSummaryEdit(root) {
      if (!s || s.root !== root) return;
      if (s.summaryEditResume == null) s.summaryEditResume = s.state === "playing";
      if (s.state !== "playing") return;
      s.state = "paused";
      token++;
      stopAudio();
      try {
        speechSynthesis.cancel();
      } catch (_) {
      }
      render();
    }
    function resumeSummaryEdit() {
      if (!s || s.root !== $("#summaryBox") || s.summaryEditResume == null) return;
      const resume = s.summaryEditResume;
      s.summaryEditResume = null;
      if (resume && s.state !== "ended") {
        s.pendingNext = false;
        speak();
      }
    }
    function afterSummaryRender(snapshot2) {
      if (!snapshot2 || !s || s.key !== snapshot2.key || s.root !== snapshot2.root) return;
      const old = snapshot2.segs;
      const fresh = segments(s.root);
      const find = (text2, near) => {
        let best = -1;
        let distance = Infinity;
        fresh.forEach((seg, i) => {
          const d = Math.abs(i - near);
          if (seg.text === text2 && d < distance) {
            best = i;
            distance = d;
          }
        });
        return best;
      };
      let index = snapshot2.text ? find(snapshot2.text, snapshot2.index) : -1;
      const removed = index < 0;
      if (removed) {
        for (let i = snapshot2.index + 1; i < old.length && index < 0; i++) index = find(old[i].text, i);
        if (index < 0) index = fresh.length;
      }
      s.segs = fresh;
      s.i = index;
      s.pendingNext = snapshot2.pendingNext || removed && snapshot2.state === "playing";
      const range = rangeOf(s.segs[s.i]);
      if (hasHighlight()) {
        const H = window.Highlight;
        if (range && !s.pendingNext) CSS.highlights.set("tts-speaking", new H(range));
        else CSS.highlights.delete("tts-speaking");
      }
      if (snapshot2.sc && snapshot2.scrollTop != null) {
        const behavior = snapshot2.sc.style.scrollBehavior;
        snapshot2.sc.style.scrollBehavior = "auto";
        if (snapshot2.follow && range && snapshot2.top != null) {
          snapshot2.sc.scrollTop += range.getBoundingClientRect().top - snapshot2.top;
        } else snapshot2.sc.scrollTop = snapshot2.scrollTop;
        snapshot2.sc.style.scrollBehavior = behavior;
      }
    }
    function listen() {
      const on = (el, type, fn, opt) => {
        el.addEventListener(type, fn, opt);
        s.cleanup.push(() => el.removeEventListener(type, fn, opt));
      };
      on(s.root, "wheel", () => {
        if (Date.now() - s.programmatic < 500) return;
        s.handScroll = Date.now();
        if (s.follow) {
          s.follow = false;
          render();
        }
      }, { passive: true });
    }
    function mount() {
      const bar = s.bar = document.createElement("div");
      bar.className = "tts-bar";
      bar.innerHTML = `<span class="tts-name">朗读${esc(s.name)}</span>
      <button class="btn icon-only small" data-t="prev" title="上一句">${svg2("prev")}</button>
      <button class="btn icon-only small tts-main" data-t="play" title="暂停"></button>
      <button class="btn icon-only small" data-t="next" title="下一句">${svg2("next")}</button>
      <button class="btn small tts-rate" data-t="rate" title="语速"></button>
      <button class="btn icon-only small" data-t="voice" title="声音">${svg2("voice")}</button>
      <button class="btn icon-only small tts-locate" data-t="locate" title="回到朗读位置">${svg2("locate")}</button>
      <button class="btn icon-only small" data-t="more" title="更多">${svg2("more")}</button>
      <button class="btn icon-only small" data-t="close" title="关闭朗读">${svg2("close")}</button>
      <div class="tts-progress"><i></i></div>`;
      (s.anchor || $(".ai-tabs")).after(bar);
      bar.onclick = (e) => {
        const b = e.target.closest("[data-t]");
        if (!b) return;
        e.stopPropagation();
        const t = b.dataset.t;
        const r = b.getBoundingClientRect();
        if (t === "prev") step(-1);
        else if (t === "next") step(1);
        else if (t === "play") toggle();
        else if (t === "close") {
          const f = s.onClose;
          stop();
          if (f) f();
        } else if (t === "locate") {
          s.follow = true;
          s.handScroll = 0;
          highlight();
          render();
        } else if (t === "rate") rateMenu(r);
        else if (t === "voice") voiceMenu(r);
        else if (t === "more") moreMenu(r);
      };
    }
    function render() {
      updateBtn();
      if (!s || !s.bar) return;
      const play = $("[data-t=play]", s.bar);
      const icon = s.state === "playing" ? "pause" : s.state === "ended" ? "again" : "play";
      if (play.dataset.icon !== icon) {
        play.innerHTML = svg2(icon);
        play.dataset.icon = icon;
      }
      play.title = s.state === "playing" ? "暂停" : s.state === "ended" ? "重新朗读" : "继续";
      $("[data-t=rate]", s.bar).textContent = rate() + "×";
      s.bar.dataset.follow = String(s.follow);
      const total = s.segs.reduce((n, x) => n + x.text.length, 0) || 1;
      const read = s.state === "ended" ? total : s.segs.slice(0, s.i).reduce((n, x) => n + x.text.length, 0);
      $(".tts-progress i", s.bar).style.width = Math.round(read / total * 1e3) / 10 + "%";
    }
    function updateBtn() {
      const b = $("#btnTts");
      if (b) {
        b.classList.toggle("primary", !!s && s.state === "playing");
        b.title = s && s.state === "playing" ? "暂停朗读" : "朗读课程重点或 AI 回答";
      }
      const bk = $("#bkTts");
      if (bk) {
        bk.classList.toggle("primary", !!s && s.state === "playing" && s.root === $("#bkView"));
        bk.title = s && s.state === "playing" ? "暂停朗读" : "朗读这一章笔记";
      }
      const bs = $("#bkSrcTts");
      if (bs) bs.classList.toggle("primary", !!s && s.state === "playing" && s.root === $("#bkSrcText"));
      const bm = $("#mentorTts");
      if (bm) {
        const reading = !!s && s.root === $("#mentorMsgs");
        bm.classList.toggle("primary", reading && s.state === "playing");
        bm.title = reading ? s.state === "playing" ? "暂停朗读" : s.state === "ended" ? "重新朗读" : "继续朗读" : "朗读老师的回答";
      }
    }
    const menuItem = (label, on, attr) => `<button class="menu-item" ${attr}>${on ? "✓ " : '<span class="tts-pad"></span>'}${esc(label)}</button>`;
    function rateMenu(r) {
      showCtx(r.left, r.bottom + 4, RATES.map((x) => menuItem(x + "×", x === rate(), `data-rate="${x}"`)).join(""), (m) => {
        $$("[data-rate]", m).forEach((el) => el.onclick = () => {
          hideCtx();
          setRate(+el.dataset.rate);
        });
      });
    }
    async function voiceMenu(r) {
      let edge = [];
      let edgeEn = [];
      try {
        ({ edge, edge_en: edgeEn = [] } = await api("tts_voices"));
      } catch (_) {
      }
      const eng = engine();
      let html3 = '<div class="menu-label">朗读来源</div>' + Object.entries(ENGINES).map(([k, v]) => menuItem(v, k === eng, `data-eng="${k}"`)).join("");
      if (eng === "edge") {
        const cur = pref("tts_voice", (edge[0] || {}).id);
        const curEn = pref("tts_voice_en", (edgeEn[0] || {}).id);
        html3 += '<div class="menu-label">声音</div>' + edge.map((v) => menuItem(v.name, v.id === cur, `data-voice="${esc(v.id)}"`)).join("") + (edgeEn.length ? '<div class="menu-label">英文句子用的声音（自动切换）</div>' + edgeEn.map((v) => menuItem(v.name, v.id === curEn, `data-voice-en="${esc(v.id)}"`)).join("") : "");
      } else if (eng === "system" && window.speechSynthesis) {
        const all = speechSynthesis.getVoices();
        const zh = all.filter((v) => /^zh/i.test(v.lang));
        const cur = pref("tts_sys_voice", "");
        html3 += '<div class="menu-label">声音（英文句子自动用系统里的英文声音）</div>' + menuItem("自动选中文声音", !cur, 'data-sys=""') + (zh.length ? zh : all).map((v) => menuItem(v.name.replace(/^Microsoft /, "").replace(/ - .*$/, ""), v.name === cur, `data-sys="${esc(v.name)}"`)).join("");
      } else if (eng === "baidu") {
        html3 += '<div class="menu-label">百度朗读只有一种声音（英文句子自动用英文读）；正在读的句子会发给百度翻译</div>';
      }
      showCtx(r.left, r.bottom + 4, html3, (m) => {
        $$("[data-eng]", m).forEach((el) => el.onclick = () => {
          hideCtx();
          change({ tts_engine: el.dataset.eng });
        });
        $$("[data-voice]", m).forEach((el) => el.onclick = () => {
          hideCtx();
          change({ tts_voice: el.dataset.voice });
        });
        $$("[data-voice-en]", m).forEach((el) => el.onclick = () => {
          hideCtx();
          change({ tts_voice_en: el.dataset.voiceEn });
        });
        $$("[data-sys]", m).forEach((el) => el.onclick = () => {
          hideCtx();
          change({ tts_sys_voice: el.dataset.sys });
        });
      });
    }
    function moreMenu(r) {
      const cur = pref("tts_hl", "yellow");
      showCtx(
        r.left,
        r.bottom + 4,
        menuItem("从头朗读", false, 'data-from="start"') + menuItem("从当前屏幕开始朗读", false, 'data-from="here"') + '<div class="menu-label">高亮颜色</div>' + Object.entries(HL).map(([k, v]) => menuItem(v[0], k === cur, `data-hl="${k}"`)).join(""),
        (m) => {
          $$("[data-from]", m).forEach((el) => el.onclick = () => {
            hideCtx();
            start(el.dataset.from, s && s.src || source());
          });
          $$("[data-hl]", m).forEach((el) => el.onclick = () => {
            hideCtx();
            S.settings.tts_hl = el.dataset.hl;
            savePrefs();
            highlight();
          });
        }
      );
    }
    function setRate(x) {
      S.settings.tts_rate = x;
      savePrefs();
      if (!s) return;
      if (s.audio) s.audio.playbackRate = x;
      else if (engine() === "system" && s.state === "playing") speak();
      render();
    }
    function change(patch) {
      Object.assign(S.settings, patch);
      savePrefs();
      if (!s) return;
      for (const p of cache.values()) p.then((u) => URL.revokeObjectURL(u)).catch(() => {
      });
      cache.clear();
      if (s.state === "playing") speak();
      else render();
    }
    function button(src = source()) {
      if (s && s.root === src.root && s.key.endsWith("|" + src.pane)) toggle();
      else start(void 0, src);
    }
    function sentenceAt(segs, x, y) {
      const p = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y);
      if (p) {
        const k = segs.findIndex((seg) => {
          const r = rangeOf(seg);
          try {
            return !!r && r.comparePoint(p.startContainer, p.startOffset) === 0;
          } catch (_) {
            return false;
          }
        });
        if (k >= 0) return k;
      }
      return segs.findIndex((seg) => {
        const r = rangeOf(seg);
        return !!r && [...r.getClientRects()].some((b) => x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 2 && y <= b.bottom + 2);
      });
    }
    function init2() {
      const btnTts = $("#btnTts");
      const bkTts = $("#bkTts");
      if (btnTts) btnTts.onclick = () => button();
      if (bkTts) bkTts.onclick = () => button();
      for (const id of ["#summaryBox", "#chatBox", "#bkView", "#bkSrcText", "#mentorMsgs"]) {
        const root = $(id);
        if (!root) continue;
        root.addEventListener("dblclick", (e) => {
          if (e.target.closest("a.tslink, a.pglink, button, img, svg, pre, .msg.user, .tts-skip")) return;
          const src = sourceFor(root);
          if (!src) return;
          const live = s && s.root === root;
          const segs = live ? s.segs : segments(root);
          const k = sentenceAt(segs, e.clientX, e.clientY);
          if (k < 0) return;
          setTimeout(() => {
            try {
              getSelection()?.removeAllRanges();
            } catch (_) {
            }
          }, 30);
          if (!live) {
            start(k, src);
            return;
          }
          if (k === s.i && s.state !== "ended") {
            toggle();
            return;
          }
          s.i = k;
          s.follow = true;
          s.handScroll = 0;
          speak();
        });
      }
      if (window.speechSynthesis) speechSynthesis.getVoices();
    }
    return {
      init: init2,
      start,
      toggle,
      stop,
      button,
      segments,
      isEnglish,
      beforeSummaryRender,
      afterSummaryRender,
      pauseSummaryEdit,
      resumeSummaryEdit,
      active: () => s,
      _state: () => s && { i: s.i, state: s.state, follow: s.follow, n: s.segs.length }
    };
  })();
  function ttsInit() {
    TTS.init();
  }
  function ttsStop(quiet = false) {
    TTS.stop(quiet);
  }
  function ttsStart(box, mode) {
    TTS.start(mode, { root: box, pane: box.id, name: "" });
  }

  // src/components/virtualList.ts
  var VIRTUAL_THRESHOLD = 120;
  var OVERSCAN = 16;
  var EST_CUE_H = 68;
  var EST_SHOT_H = 210;
  var CueVirtualList = class {
    box;
    cb;
    inner = null;
    topSpacer = null;
    bottomSpacer = null;
    contentHost = null;
    slots = [];
    heights = [];
    offsets = [];
    cueSlotIndex = /* @__PURE__ */ new Map();
    cueDomMap = /* @__PURE__ */ new Map();
    shotPool = /* @__PURE__ */ new Map();
    cueHeightCache = /* @__PURE__ */ new Map();
    shotHeightCache = /* @__PURE__ */ new Map();
    lastDocPath = "";
    mountedRange = [0, -1];
    isVirtual = false;
    rafPending = false;
    programScrollUntil = 0;
    ro = null;
    onScrollBound;
    constructor(box, cb) {
      this.box = box;
      this.cb = cb;
      this.onScrollBound = () => {
        if (!this.isVirtual || this.rafPending) return;
        if (performance.now() < this.programScrollUntil) return;
        this.rafPending = true;
        requestAnimationFrame(() => {
          this.rafPending = false;
          this.renderWindow();
        });
      };
      this.box.addEventListener("scroll", this.onScrollBound, { passive: true });
      if (typeof ResizeObserver !== "undefined") {
        this.ro = new ResizeObserver((entries2) => {
          let changed = false;
          let deltaAbove = 0;
          const viewTop = this.box.scrollTop;
          for (const entry of entries2) {
            const el = entry.target;
            if (el.classList.contains("cue-editing-offscreen")) continue;
            const slotIdx = +(el.dataset.vslot ?? -1);
            if (slotIdx < 0 || slotIdx >= this.heights.length) continue;
            const h = Math.max(24, Math.ceil(el.getBoundingClientRect().height));
            const oldH = this.heights[slotIdx];
            if (Math.abs(h - oldH) > 1) {
              if (this.offsets[slotIdx] + oldH <= viewTop + 1) {
                deltaAbove += h - oldH;
              }
              this.heights[slotIdx] = h;
              const slot = this.slots[slotIdx];
              if (slot) {
                if (slot.kind === "cue") this.cueHeightCache.set(slot.cueIdx, h);
                else if (slot.shot) this.shotHeightCache.set(this.shotKey(slot.shot), h);
              }
              changed = true;
            }
          }
          if (changed && this.isVirtual) {
            this.rebuildOffsets();
            this.updateSpacers();
            if (deltaAbove !== 0) {
              const behavior = this.box.style.scrollBehavior;
              this.box.style.scrollBehavior = "auto";
              this.box.scrollTop = Math.max(0, this.box.scrollTop + deltaAbove);
              this.box.style.scrollBehavior = behavior;
            }
          }
        });
      }
    }
    cueEl(i) {
      const cached = this.cueDomMap.get(i);
      if (cached && cached.isConnected) return cached;
      return this.box.querySelector(`.cue[data-i="${i}"]`);
    }
    findIndex(t) {
      const segs = S.doc ? S.doc.segments || [] : [];
      let lo = 0;
      let hi = segs.length - 1;
      let ans = -1;
      while (lo <= hi) {
        const mid = lo + hi >> 1;
        if (segs[mid].start <= t + 0.05) {
          ans = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      return ans;
    }
    renderAll(preserveShots = []) {
      const segs = S.doc && S.doc.segments || [];
      const curPath = S.path || "";
      const sameDoc = curPath === this.lastDocPath && segs.length > 0;
      this.lastDocPath = curPath;
      this.ro?.disconnect();
      this.cueDomMap.clear();
      this.cueSlotIndex.clear();
      this.mountedRange = [0, -1];
      if (!sameDoc) {
        this.shotPool.clear();
        this.cueHeightCache.clear();
        this.shotHeightCache.clear();
      } else {
        const oldShots = preserveShots.length ? preserveShots : [...this.box.querySelectorAll(".sub-shot")];
        for (const el of oldShots) {
          el.remove();
          const key = el.dataset.key;
          if (key && !this.shotPool.has(key)) this.shotPool.set(key, el);
        }
      }
      if (!segs.length) {
        this.isVirtual = false;
        this.slots = [];
        this.heights = [];
        this.offsets = [];
        this.inner = null;
        this.box.innerHTML = '<div class="cues-empty">这个文件还没有字幕。<br>点上方的「生成字幕」或「一键整理」开始。</div>';
        return;
      }
      this.buildSlots(segs);
      this.isVirtual = segs.length > VIRTUAL_THRESHOLD;
      this.box.textContent = "";
      this.inner = document.createElement("div");
      this.inner.className = "cues-inner";
      if (!this.isVirtual) {
        this.topSpacer = null;
        this.bottomSpacer = null;
        this.contentHost = this.inner;
        this.box.appendChild(this.inner);
        const frag = document.createDocumentFragment();
        for (let s = 0; s < this.slots.length; s++) {
          const el = this.buildSlotNode(s);
          frag.appendChild(el);
        }
        this.inner.appendChild(frag);
      } else {
        this.topSpacer = document.createElement("div");
        this.topSpacer.className = "v-spacer";
        this.contentHost = document.createElement("div");
        this.contentHost.className = "v-window";
        this.bottomSpacer = document.createElement("div");
        this.bottomSpacer.className = "v-spacer";
        this.inner.append(this.topSpacer, this.contentHost, this.bottomSpacer);
        this.box.appendChild(this.inner);
        this.renderWindow(true);
      }
    }
    refreshShotsOnly() {
      const segs = S.doc && S.doc.segments || [];
      if (!segs.length) return;
      if (!this.isVirtual) {
        const inner = this.inner;
        if (!inner) return;
        const oldShots = [...inner.querySelectorAll(".sub-shot")];
        for (const el of oldShots) {
          el.remove();
          if (el.dataset.key && !this.shotPool.has(el.dataset.key)) this.shotPool.set(el.dataset.key, el);
        }
        const shots = S.doc && S.doc.sub_shots || [];
        shots.map((x, k) => ({ x, k, i: this.findIndex(x.at) })).sort((a, b) => a.i - b.i || a.x.t - b.x.t).forEach(({ x, k, i }) => {
          const el = this.getOrCreateShot(x, k);
          const cue = this.cueEl(i);
          if (cue) {
            let after = cue;
            while (after.nextElementSibling && after.nextElementSibling.classList.contains("sub-shot")) {
              after = after.nextElementSibling;
            }
            after.after(el);
          } else {
            inner.prepend(el);
          }
        });
        return;
      }
      this.buildSlots(segs);
      this.renderWindow(true);
    }
    ensureRendered(cueIndex) {
      const existing = this.cueEl(cueIndex);
      if (existing && !existing.classList.contains("cue-editing-offscreen")) return existing;
      if (!this.isVirtual) return existing || null;
      const slotIdx = this.cueSlotIndex.get(cueIndex);
      if (slotIdx == null) return null;
      const targetTop = this.offsets[slotIdx] || 0;
      const viewH = this.box.clientHeight || 600;
      const behavior = this.box.style.scrollBehavior;
      this.box.style.scrollBehavior = "auto";
      this.programScrollUntil = performance.now() + 120;
      this.renderWindow(true, slotIdx);
      this.box.scrollTop = Math.max(0, targetTop - viewH * 0.35);
      this.box.style.scrollBehavior = behavior;
      return this.cueEl(cueIndex);
    }
    scrollToCue(cueIndex, block2 = "center") {
      const el = this.ensureRendered(cueIndex);
      if (el) {
        el.scrollIntoView({ block: block2 });
      }
      return el;
    }
    updateCueHighlights() {
      const q = (S.searchQuery || "").trim();
      const highlight = this.cb.highlightNodeText;
      if (!highlight) return;
      for (const [idx, el] of this.cueDomMap.entries()) {
        const seg = S.doc?.segments?.[idx];
        if (!seg) continue;
        const src = el.querySelector(".src");
        const tr = el.querySelector(".tr");
        if (src && document.activeElement !== src) highlight(src, seg.text || "", q);
        if (tr && document.activeElement !== tr) highlight(tr, seg.tr || "", q);
      }
    }
    shotKey(x) {
      return `${S.path}|${x.t}|${x.crop ? x.crop.join(",") : ""}|${window.marksKey ? window.marksKey(x.marks) : ""}`;
    }
    buildSlots(segs) {
      this.cueSlotIndex.clear();
      const slots = [];
      const shots = S.doc && S.doc.sub_shots || [];
      const grouped = /* @__PURE__ */ new Map();
      shots.forEach((x, k) => {
        const idx = this.findIndex(x.at);
        const list2 = grouped.get(idx) || [];
        list2.push({ x, k });
        grouped.set(idx, list2);
      });
      for (const list2 of grouped.values()) {
        list2.sort((a, b) => a.x.t - b.x.t);
      }
      const pre = grouped.get(-1) || [];
      for (const s of pre) {
        slots.push({ kind: "shot", cueIdx: -1, shotIdx: s.k, shot: s.x });
      }
      for (let i = 0; i < segs.length; i++) {
        this.cueSlotIndex.set(i, slots.length);
        slots.push({ kind: "cue", cueIdx: i });
        const after = grouped.get(i) || [];
        for (const s of after) {
          slots.push({ kind: "shot", cueIdx: i, shotIdx: s.k, shot: s.x });
        }
      }
      this.slots = slots;
      this.heights = slots.map((s) => s.kind === "shot" ? this.shotHeightCache.get(this.shotKey(s.shot)) ?? EST_SHOT_H : this.cueHeightCache.get(s.cueIdx) ?? EST_CUE_H);
      this.rebuildOffsets();
    }
    rebuildOffsets() {
      const n = this.heights.length;
      this.offsets = new Array(n + 1);
      let acc = 0;
      for (let i = 0; i < n; i++) {
        this.offsets[i] = acc;
        acc += this.heights[i];
      }
      this.offsets[n] = acc;
    }
    slotAtY(y) {
      let lo = 0;
      let hi = this.slots.length - 1;
      let ans = 0;
      while (lo <= hi) {
        const mid = lo + hi >> 1;
        if (this.offsets[mid] <= y) {
          ans = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      return ans;
    }
    renderWindow(force = false, anchorSlot) {
      if (!this.isVirtual || !this.contentHost) return;
      const total = this.slots.length;
      if (!total) return;
      const top = this.box.scrollTop;
      const viewH = this.box.clientHeight || 600;
      let start = anchorSlot != null ? Math.max(0, anchorSlot - OVERSCAN) : Math.max(0, this.slotAtY(top) - OVERSCAN);
      let end = anchorSlot != null ? Math.min(total - 1, anchorSlot + OVERSCAN) : Math.min(total - 1, this.slotAtY(top + viewH) + OVERSCAN);
      if (!force && start === this.mountedRange[0] && end === this.mountedRange[1]) {
        return;
      }
      const activeCue = document.activeElement instanceof Element ? document.activeElement.closest(".cue") : null;
      const editingCueEl = (S.editing && S.editing.isConnected ? S.editing.closest(".cue") : null) || (activeCue && this.contentHost.contains(activeCue) ? activeCue : null);
      const editingIdx = editingCueEl ? +(editingCueEl.dataset.i ?? -1) : -1;
      const editingSlot = editingIdx >= 0 ? this.cueSlotIndex.get(editingIdx) : void 0;
      this.mountedRange = [start, end];
      this.ro?.disconnect();
      for (const sh of [...this.contentHost.querySelectorAll(".sub-shot")]) {
        const key = sh.dataset.key;
        if (key && !this.shotPool.has(key)) this.shotPool.set(key, sh);
      }
      const keepInHost = !!(editingCueEl && editingCueEl.parentElement === this.contentHost && editingIdx >= 0);
      this.cueDomMap.clear();
      if (keepInHost && editingCueEl) {
        for (const child of [...this.contentHost.children]) {
          if (child !== editingCueEl) child.remove();
        }
        if (editingSlot != null && editingSlot >= start && editingSlot <= end) {
          editingCueEl.classList.remove("cue-editing-offscreen");
          editingCueEl.dataset.vslot = String(editingSlot);
          this.cueDomMap.set(editingIdx, editingCueEl);
          this.ro?.observe(editingCueEl);
          const beforeFrag = document.createDocumentFragment();
          for (let s = start; s < editingSlot; s++) {
            const el = this.buildSlotNode(s);
            beforeFrag.appendChild(el);
            this.ro?.observe(el);
          }
          const afterFrag = document.createDocumentFragment();
          for (let s = editingSlot + 1; s <= end; s++) {
            const el = this.buildSlotNode(s);
            afterFrag.appendChild(el);
            this.ro?.observe(el);
          }
          this.contentHost.insertBefore(beforeFrag, editingCueEl);
          this.contentHost.appendChild(afterFrag);
        } else {
          editingCueEl.classList.add("cue-editing-offscreen");
          this.cueDomMap.set(editingIdx, editingCueEl);
          const frag = document.createDocumentFragment();
          for (let s = start; s <= end; s++) {
            const el = this.buildSlotNode(s);
            frag.appendChild(el);
            this.ro?.observe(el);
          }
          this.contentHost.appendChild(frag);
        }
      } else {
        const frag = document.createDocumentFragment();
        for (let s = start; s <= end; s++) {
          const el = this.buildSlotNode(s);
          frag.appendChild(el);
          this.ro?.observe(el);
        }
        this.contentHost.replaceChildren(frag);
      }
      this.updateSpacers();
    }
    updateSpacers() {
      if (!this.topSpacer || !this.bottomSpacer) return;
      const [start, end] = this.mountedRange;
      const topH = this.offsets[start] || 0;
      const totalH = this.offsets[this.slots.length] || 0;
      const bottomH = end >= start ? Math.max(0, totalH - (this.offsets[end + 1] || 0)) : totalH;
      this.topSpacer.style.height = topH + "px";
      this.bottomSpacer.style.height = bottomH + "px";
    }
    getOrCreateShot(x, k) {
      const key = this.shotKey(x);
      let el = this.shotPool.get(key);
      if (el) {
        this.shotPool.delete(key);
        el.dataset.sk = String(k);
        el.classList.toggle("sized", !!x.w);
        el.style.maxWidth = x.w ? `${x.w + 2}px` : "";
        return el;
      }
      el = this.cb.createShotElement(x, k);
      el.dataset.key = key;
      return el;
    }
    buildSlotNode(slotIdx) {
      const slot = this.slots[slotIdx];
      if (slot.kind === "shot") {
        const el = this.getOrCreateShot(slot.shot, slot.shotIdx || 0);
        el.dataset.vslot = String(slotIdx);
        return el;
      }
      const i = slot.cueIdx;
      const seg = S.doc.segments[i];
      const d = this.cb.doubtOf(seg);
      const isFixed = !!(S.doc?.fixes || []).some((f) => f.by === "ai" && (f.t != null ? Math.abs(f.t - seg.start) < 0.02 : f.after === seg.text));
      const cue = document.createElement("div");
      cue.className = "cue" + (d ? " doubt" : "") + (isFixed ? " fixed" : "") + (i === S.active ? " active" : "") + (S.hits.includes(i) ? " hit" : "") + (S.hitPos >= 0 && S.hits[S.hitPos] === i ? " current" : "");
      cue.dataset.i = String(i);
      cue.dataset.vslot = String(slotIdx);
      const tsBtn = document.createElement("button");
      tsBtn.className = "ts";
      tsBtn.tabIndex = -1;
      tsBtn.title = "跳到这里";
      tsBtn.textContent = fmt(seg.start);
      const body = document.createElement("div");
      body.className = "cue-body";
      const srcEl = document.createElement("div");
      srcEl.className = "src";
      srcEl.setAttribute("contenteditable", "plaintext-only");
      srcEl.setAttribute("spellcheck", "false");
      if (this.cb.highlightNodeText && S.searchQuery) {
        this.cb.highlightNodeText(srcEl, seg.text || "", S.searchQuery);
      } else {
        srcEl.textContent = seg.text || "";
      }
      const trEl = document.createElement("div");
      trEl.className = "tr";
      trEl.setAttribute("contenteditable", "plaintext-only");
      trEl.setAttribute("spellcheck", "false");
      trEl.dataset.ph = S.doc.lang === "en" ? "（还没有译文，点「翻译」或在这里手动输入）" : "";
      if (this.cb.highlightNodeText && S.searchQuery) {
        this.cb.highlightNodeText(trEl, seg.tr || "", S.searchQuery);
      } else {
        trEl.textContent = seg.tr || "";
      }
      body.append(srcEl, trEl);
      if (d) {
        const tag2 = document.createElement("div");
        tag2.className = "doubt-tag";
        tag2.innerHTML = `<span class="why" title="${esc(d.reason)}">存疑：${esc(d.reason)}</span><button data-doubt="play" title="单句循环播放这一句">回听</button><button data-doubt="ok" title="去掉存疑标记">已确认</button>`;
        body.appendChild(tag2);
      }
      const tools = document.createElement("div");
      tools.className = "cue-tools";
      tools.innerHTML = this.cb.cueToolsHTML();
      cue.append(tsBtn, body, tools);
      this.cueDomMap.set(i, cue);
      return cue;
    }
  };

  // src/modules/subSearch.ts
  var bridge2 = null;
  function highlightPlainText(el, text2, query) {
    const q = (query || "").trim();
    if (!q || !text2) {
      el.textContent = text2 || "";
      return;
    }
    const lowText = text2.toLowerCase();
    const lowQ = q.toLowerCase();
    if (!lowText.includes(lowQ)) {
      el.textContent = text2;
      return;
    }
    el.textContent = "";
    let pos = 0;
    let idx = lowText.indexOf(lowQ, pos);
    while (idx !== -1) {
      if (idx > pos) el.appendChild(document.createTextNode(text2.slice(pos, idx)));
      const mark = document.createElement("mark");
      mark.textContent = text2.slice(idx, idx + q.length);
      el.appendChild(mark);
      pos = idx + q.length;
      idx = lowText.indexOf(lowQ, pos);
    }
    if (pos < text2.length) el.appendChild(document.createTextNode(text2.slice(pos)));
  }
  function runSearch(jump) {
    const input = $("#search");
    if (!input) return;
    const q = input.value.trim().toLowerCase();
    S.searchQuery = input.value.trim();
    $$(".cue.hit", $("#cues")).forEach((el) => el.classList.remove("hit", "current"));
    S.hits = [];
    if (!q || !S.doc) {
      $("#searchCount").textContent = "";
      bridge2?.updateCueHighlights();
      return;
    }
    S.doc.segments.forEach((s, i) => {
      if ((String(s.text || "") + " " + String(s.tr || "")).toLowerCase().includes(q)) S.hits.push(i);
    });
    bridge2?.updateCueHighlights();
    S.hits.forEach((i) => {
      const el = bridge2?.cueEl(i);
      if (el) el.classList.add("hit");
    });
    if (S.hitPos >= S.hits.length) S.hitPos = S.hits.length ? 0 : -1;
    $("#searchCount").textContent = S.hits.length ? `${S.hitPos >= 0 ? S.hitPos + 1 : 0}/${S.hits.length}` : "无结果";
    if (jump && S.hits.length) {
      stepHit(1);
    }
  }
  function stepHit(delta) {
    if (!S.hits.length) return;
    if (S.hitPos < 0) S.hitPos = delta < 0 ? S.hits.length - 1 : 0;
    else S.hitPos = (S.hitPos + delta + S.hits.length) % S.hits.length;
    $$(".cue.current", $("#cues")).forEach((el2) => el2.classList.remove("current"));
    const targetIdx = S.hits[S.hitPos];
    const el = bridge2?.ensureCueRendered(targetIdx);
    if (el) {
      el.classList.add("hit", "current");
      el.scrollIntoView({ block: "center" });
      S.userScrollAt = Date.now();
    }
    $("#searchCount").textContent = `${S.hitPos + 1}/${S.hits.length}`;
  }
  function canReplaceInSegment(seg, findText, replaceText) {
    const re = new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const before = seg.text || "";
    if (!re.test(before)) return false;
    re.lastIndex = 0;
    return before.replace(re, () => replaceText) !== before;
  }
  function replaceInSegment(seg, findText, replaceText) {
    const re = new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const before = seg.text || "";
    if (!re.test(before)) return false;
    re.lastIndex = 0;
    const after = before.replace(re, () => replaceText);
    if (after === before) return false;
    seg.text = after;
    bridge2?.recordFix(S.doc, seg, before, after, "manual");
    return true;
  }
  function replaceOne() {
    if (!S.doc || !S.hits.length) return;
    const findText = ($("#search")?.value || "").trim();
    const replaceText = $("#replaceInput")?.value ?? "";
    if (!findText) return;
    const idx = S.hitPos >= 0 ? S.hits[S.hitPos] : S.hits[0];
    const seg = S.doc.segments?.[idx];
    if (!seg || !canReplaceInSegment(seg, findText, replaceText)) {
      toast("当前这一句原文里没有可替换的匹配词");
      return;
    }
    bridge2?.snapshot();
    replaceInSegment(seg, findText, replaceText);
    bridge2?.markDirty();
    bridge2?.renderCues();
    toast("已替换 1 处并记入校对记录");
  }
  function replaceAll() {
    if (!S.doc || !S.hits.length) return;
    const findText = ($("#search")?.value || "").trim();
    const replaceText = $("#replaceInput")?.value ?? "";
    if (!findText) return;
    const hasChange = S.hits.some((idx) => {
      const seg = S.doc.segments?.[idx];
      return seg && canReplaceInSegment(seg, findText, replaceText);
    });
    if (!hasChange) {
      toast("没有可替换的原文内容");
      return;
    }
    bridge2?.snapshot();
    let count = 0;
    for (const idx of S.hits) {
      const seg = S.doc.segments?.[idx];
      if (seg && replaceInSegment(seg, findText, replaceText)) count++;
    }
    bridge2?.markDirty();
    bridge2?.renderCues();
    toast(`已替换 ${count} 句并记入校对记录`);
  }
  function bindSubSearch(b) {
    bridge2 = b;
    const searchInput = $("#search");
    if (searchInput) {
      searchInput.oninput = () => {
        S.hitPos = -1;
        runSearch(false);
      };
      searchInput.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          stepHit(e.shiftKey ? -1 : 1);
        }
      };
    }
    const btnPrev = $("#btnSearchPrev");
    const btnNext = $("#btnSearchNext");
    if (btnPrev) btnPrev.onclick = () => stepHit(-1);
    if (btnNext) btnNext.onclick = () => stepHit(1);
    const btnToggle = $("#btnToggleReplace");
    const bar = $("#subReplaceBar");
    if (btnToggle && bar) {
      btnToggle.onclick = () => {
        bar.hidden = !bar.hidden;
        btnToggle.classList.toggle("active", !bar.hidden);
        if (!bar.hidden) $("#replaceInput")?.focus();
      };
    }
    const btnOne = $("#btnReplaceOne");
    const btnAll = $("#btnReplaceAll");
    if (btnOne) btnOne.onclick = replaceOne;
    if (btnAll) btnAll.onclick = replaceAll;
  }

  // src/modules/subtitles.ts
  var bridge3 = null;
  var vlist = null;
  var lastCaret = { i: -1, field: "src", pos: null };
  var ICONS = {
    split: '<svg viewBox="0 0 24 24"><path d="M4 12h16M12 4v4m0 8v4"/></svg>',
    merge: '<svg viewBox="0 0 24 24"><path d="M7 4v6a5 5 0 0 0 10 0V4M12 15v5"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
  };
  var cueToolsHTML = () => `<button data-act="split" title="在光标处拆成两句，并从拆开处播放">${ICONS.split}</button><button data-act="merge" title="与下一句合并">${ICONS.merge}</button><button data-act="del" title="删除这一句">${ICONS.del}</button>`;
  function doubtOf(seg) {
    const ds = S.doc && S.doc.doubts;
    return ds && seg ? ds.find((d) => Math.abs(d.t - seg.start) < 0.02) || null : null;
  }
  async function frameUrl(t, small = false, crop, marks) {
    const key = `${S.path}|${t}|${small ? "s" : ""}|${crop ? crop.join(",") : ""}|${marksKey(marks)}`;
    const cache = S.frameUrls;
    if (!cache[key]) {
      cache[key] = api("frame_url", { path: S.path, t, small, crop: crop || null, marks: marks || null }).then((r) => r.url || "").catch(() => {
        delete cache[key];
        return "";
      });
    }
    return cache[key];
  }
  function setShotProp(x, k, v) {
    if (v) x[k] = v;
    else delete x[k];
    return x;
  }
  function createShotElement(x, k) {
    const tpl = document.createElement("template");
    tpl.innerHTML = `<div class="sub-shot" data-key="">
    <img alt="" title="点击看大图">
    <div class="sub-shot-bar"><a class="tslink" data-t="${x.t}">[${fmt(x.t)}]</a> 截图
      <span class="grow"></span>
      <button data-ss="up" title="挪到上一句后面">↑ 上移</button><button data-ss="down" title="挪到下一句后面">↓ 下移</button><button data-ss="edit" title="编辑截图：裁剪、画箭头方框、写字、翻译、复制、保存">✏ 编辑</button><button data-ss="size" title="调整大小">⇲ 大小</button><button data-ss="copy" title="复制这张截图到剪贴板">复制</button><button data-ss="save" title="另存为这张截图">另存为</button><button data-ss="del" title="删掉这张截图">删除</button></div>
  </div>`;
    const el = tpl.content.firstElementChild;
    el.dataset.sk = String(k);
    el.classList.toggle("sized", !!x.w);
    el.style.maxWidth = x.w ? `${x.w + 2}px` : "";
    const img = $("img", el);
    img.onload = () => bridge3?.refollowActiveCue();
    img.onerror = () => bridge3?.refollowActiveCue();
    frameUrl(x.t, false, x.crop, x.marks).then((u) => {
      if (u && img) img.src = u;
    }).catch(() => {
    });
    return el;
  }
  function ensureVList() {
    const box = $("#cues");
    if (!box) return null;
    if (!vlist) {
      vlist = new CueVirtualList(box, {
        doubtOf,
        cueToolsHTML,
        createShotElement,
        highlightNodeText: highlightPlainText
      });
    }
    return vlist;
  }
  function cueEl(i) {
    return ensureVList()?.cueEl(i) || null;
  }
  function ensureCueRendered(i) {
    return ensureVList()?.ensureRendered(i) || null;
  }
  function updateCueHighlights() {
    ensureVList()?.updateCueHighlights();
  }
  function findIndex(t) {
    const segs = S.doc ? S.doc.segments : [];
    let lo = 0, hi = segs.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = lo + hi >> 1;
      if (segs[mid].start <= t + 0.05) {
        ans = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return ans;
  }
  function isEditing() {
    const el = S.editing;
    if (el && el.isConnected && document.activeElement === el) return true;
    S.editing = null;
    return false;
  }
  function cuePlaybackTop() {
    const v = $("#video");
    if (!v || v.paused || !S.settings?.follow || isEditing() || Date.now() - S.userScrollAt < 2500) return null;
    const el = cueEl(S.active) || cueEl(findIndex(v.currentTime || 0));
    if (!el) return null;
    const box = $("#cues").getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    return rect.bottom > box.top && rect.top < box.bottom ? rect.top : null;
  }
  function restoreCuePlayback(top) {
    const v = $("#video");
    const box = $("#cues");
    if (top == null || !v || !box || v.paused || !S.settings?.follow) return;
    const i = findIndex(v.currentTime || 0);
    const el = ensureCueRendered(i);
    if (!el) return;
    const behavior = box.style.scrollBehavior;
    box.style.scrollBehavior = "auto";
    box.scrollTop += el.getBoundingClientRect().top - top;
    box.style.scrollBehavior = behavior;
    bridge3?.followCue(i);
  }
  function renderCues() {
    const box = $("#cues");
    if (!box) return;
    const playbackTop = cuePlaybackTop();
    const segs = S.doc ? S.doc.segments : [];
    const oldShots = [...$$(".sub-shot", box)];
    ensureVList()?.renderAll(oldShots);
    S.active = -1;
    $("#cueCount").textContent = segs.length ? `${segs.length} 句` : "";
    updateDoubtBtn();
    bridge3?.runSearch(false);
    const behavior = box.style.scrollBehavior;
    if (playbackTop != null) box.style.scrollBehavior = "auto";
    bridge3?.updateActive(true, playbackTop != null);
    if (playbackTop != null) {
      restoreCuePlayback(playbackTop);
      box.style.scrollBehavior = behavior;
    }
    syncUndoButtons();
  }
  function placeSubShots(_old, preservePlayback = true) {
    const playbackTop = preservePlayback ? cuePlaybackTop() : null;
    ensureVList()?.refreshShotsOnly();
    if (playbackTop != null) restoreCuePlayback(playbackTop);
  }
  function keepCueInPlace(i, fn) {
    const playbackTop = cuePlaybackTop();
    if (playbackTop != null) {
      fn();
      return;
    }
    const box = $("#cues");
    const a = cueEl(i);
    const top0 = a ? a.getBoundingClientRect().top : null;
    const st0 = box.scrollTop;
    fn();
    const segs = S.doc.segments;
    const el = ensureCueRendered(Math.min(i, segs.length - 1));
    box.style.scrollBehavior = "auto";
    if (el && top0 != null) box.scrollTop += el.getBoundingClientRect().top - top0;
    else box.scrollTop = st0;
    box.style.scrollBehavior = "";
  }
  function insertSubShot() {
    const v = $("#video");
    if (!S.doc || !v.getAttribute("src")) return;
    if (!S.info || !S.info.has_video) {
      toast("这是音频，没有画面可以截");
      return;
    }
    if (!S.doc.segments.length) {
      toast("还没有字幕，先生成字幕再插截图");
      return;
    }
    v.pause();
    const t = +v.currentTime.toFixed(2);
    const i = Math.max(0, findIndex(t));
    S.doc.sub_shots = S.doc.sub_shots || [];
    if (S.doc.sub_shots.some((x) => Math.abs(x.t - t) < 0.5)) {
      toast("这个时间已经插过一张了");
      return;
    }
    snapshot();
    S.doc.sub_shots.push({ t, at: S.doc.segments[i].start });
    placeSubShots();
    markDirty();
    ensureCueRendered(i);
    const el = $(`.sub-shot[data-sk="${S.doc.sub_shots.length - 1}"]`);
    if (el) el.scrollIntoView({ block: "nearest" });
    toast("截图插在这一句后面了；位置不对可以点图下面的「上移 / 下移」", { ms: 5e3 });
  }
  async function moveSubShot(k, act) {
    const x = (S.doc.sub_shots || [])[k];
    const segs = S.doc.segments;
    if (!x) return;
    if (act === "edit") {
      const r = await openShotEdit(x.t, x);
      if (r) {
        snapshot();
        setShotProp(x, "crop", r.crop);
        setShotProp(x, "marks", r.marks);
        placeSubShots();
        markDirty();
        bridge3?.refollowActiveCue();
      }
      return;
    }
    let focusCue = -1;
    if (act === "del") {
      if (!await showConfirm("删掉这张截图？", { okText: "删除", danger: true })) return;
      snapshot();
      S.doc.sub_shots.splice(k, 1);
    } else {
      const i = findIndex(x.at);
      const j = act === "up" ? i - 1 : i + 1;
      if (j < -1 || j >= segs.length) {
        toast(act === "up" ? "已经在最前面了" : "已经在最后面了");
        return;
      }
      snapshot();
      x.at = j < 0 ? -1 : segs[j].start;
      focusCue = Math.max(0, j);
    }
    placeSubShots();
    markDirty();
    if (act !== "del") ensureCueRendered(focusCue);
    const el = $(`.sub-shot[data-sk="${k}"]`);
    if (el && $("#video")?.paused) el.scrollIntoView({ block: "nearest" });
    else bridge3?.refollowActiveCue();
  }
  function doubtIndexes() {
    if (!S.doc || !(S.doc.doubts || []).length) return [];
    return S.doc.segments.map((seg, i) => doubtOf(seg) ? i : -1).filter((i) => i >= 0);
  }
  function updateDoubtBtn() {
    const n = doubtIndexes().length;
    const btn = $("#btnDoubts");
    btn.hidden = !n;
    btn.textContent = `存疑 ${n}`;
  }
  function playLoop(i) {
    const seg = S.doc.segments[i];
    if (!seg) return;
    $("#optLoop").checked = true;
    S.loopIdx = i;
    bridge3?.seek(seg.start, true);
    const el = ensureCueRendered(i);
    if (el) {
      el.scrollIntoView({ block: "center" });
      S.userScrollAt = Date.now();
    }
  }
  function nextDoubt() {
    const list2 = doubtIndexes();
    if (!list2.length) return;
    const i = list2.find((x) => x > S.active) ?? list2[0];
    playLoop(i);
  }
  function resolveDoubt(i) {
    const seg = S.doc.segments[i];
    const d = doubtOf(seg);
    if (!d) return;
    snapshot();
    S.doc.doubts = S.doc.doubts.filter((x) => x !== d);
    const el = cueEl(i);
    if (el) {
      el.classList.remove("doubt");
      const tag2 = $(".doubt-tag", el);
      if (tag2) tag2.remove();
    }
    updateDoubtBtn();
    markDirty();
  }
  function recordFix(doc, seg, before, after, by) {
    if (!doc || !seg || !before || before === after) return;
    const list2 = doc.fixes || (doc.fixes = []);
    const old = list2.find((f) => Math.abs(f.t - seg.start) < 0.05 && f.after === before);
    if (old) {
      old.after = after;
      if (by === "manual") old.by = "manual";
    } else {
      list2.push({ t: seg.start, before, after, by });
    }
    if (list2.length > 1500) list2.splice(0, list2.length - 1500);
  }
  function snapshot() {
    pushCueUndo();
  }
  function undo() {
    if (!S.undo.length) return false;
    const box = $("#cues");
    const top = box.getBoundingClientRect().top;
    const first = [...$$(".cue", box)].find((el) => el.getBoundingClientRect().bottom > top);
    S.redo.push(makeSnapshot());
    if (S.redo.length > MAX_UNDO) S.redo.shift();
    applyCueSnapshot(S.undo.pop());
    S.undoTarget = "cues";
    syncUndoButtons();
    keepCueInPlace(first ? +(first.dataset.i || -1) : -1, renderCues);
    markDirty();
    toast("已撤销");
    return true;
  }
  function redo() {
    if (!S.redo.length) return false;
    const box = $("#cues");
    const top = box.getBoundingClientRect().top;
    const first = [...$$(".cue", box)].find((el) => el.getBoundingClientRect().bottom > top);
    S.undo.push(makeSnapshot());
    if (S.undo.length > MAX_UNDO) S.undo.shift();
    applyCueSnapshot(S.redo.pop());
    S.undoTarget = "cues";
    syncUndoButtons();
    keepCueInPlace(first ? +(first.dataset.i || -1) : -1, renderCues);
    markDirty();
    toast("已重做");
    return true;
  }
  function caretOffset(el) {
    const sel = getSelection();
    if (!sel || !sel.rangeCount || !el.contains(sel.anchorNode)) return null;
    const r = sel.getRangeAt(0).cloneRange();
    r.selectNodeContents(el);
    r.setEnd(sel.anchorNode, sel.anchorOffset);
    return r.toString().length;
  }
  function cueAction(act, i) {
    const segs = S.doc.segments;
    const seg = segs[i];
    if (!seg) return;
    let split = null;
    if (act === "split") {
      const pos = lastCaret.i === i && lastCaret.field === "src" && lastCaret.pos != null ? lastCaret.pos : null;
      const text2 = seg.text;
      const at = pos != null && pos > 0 && pos < text2.length ? pos : Math.round(text2.length / 2);
      snapshot();
      const mid = +(seg.start + (seg.end - seg.start) * at / Math.max(1, text2.length)).toFixed(2);
      const part2 = { start: mid, end: seg.end, text: text2.slice(at).trim(), tr: "" };
      split = { part1: seg, part2, mid, req: { start: seg.start, end: seg.end, before: text2.slice(0, at), after: text2.slice(at), guess: mid } };
      segs.splice(i + 1, 0, part2);
      seg.text = text2.slice(0, at).trim();
      seg.end = mid;
    } else if (act === "merge") {
      const next = segs[i + 1];
      if (!next) {
        toast("这已经是最后一句了");
        return;
      }
      snapshot();
      const sep = /[A-Za-z0-9,.!?]$/.test(seg.text) && /^[A-Za-z0-9]/.test(next.text) ? " " : "";
      seg.text = seg.text + sep + next.text;
      seg.tr = [seg.tr, next.tr].filter(Boolean).join("");
      seg.end = next.end;
      segs.splice(i + 1, 1);
    } else if (act === "del") {
      snapshot();
      segs.splice(i, 1);
    }
    keepCueInPlace(i, renderCues);
    markDirty();
    if (split) snapSplit(i, split);
  }
  async function snapSplit(i, sp) {
    const v = $("#video");
    const doc = S.doc;
    const path = S.path;
    v.pause();
    let t = null;
    try {
      const r = await Promise.race([
        api("split_time", { path, lang: doc.lang || "zh", ...sp.req }),
        new Promise((res) => setTimeout(() => res({}), 15e3))
      ]);
      t = r && typeof r.t === "number" ? r.t : null;
    } catch (_) {
    }
    const segs = S.doc === doc ? doc.segments : [];
    const still = segs[i] === sp.part1 && segs[i + 1] === sp.part2 && sp.part2.start === sp.mid && sp.part1.end === sp.mid;
    if (!still) return;
    if (t != null && Math.abs(t - sp.mid) >= 0.05) {
      sp.part1.end = sp.part2.start = t;
      keepCueInPlace(i, renderCues);
      markDirty();
    }
    S.userScrollAt = Date.now();
    bridge3?.seek(sp.part2.start, true);
  }
  function markDirty() {
    if (!S.doc) return;
    S.dirty = true;
    updateSaveLabel();
    clearTimeout(S.saveTimer);
    S.saveTimer = setTimeout(() => save(), 1200);
  }
  function updateSaveLabel() {
    const b = $("#btnSave");
    if (!b) return;
    b.classList.toggle("dirty", S.dirty);
    b.title = S.dirty ? "有修改还没保存（会自动保存）" : S.lastSaved ? `已保存 ${S.lastSaved}` : "保存（Ctrl+S）";
    const lbl = $("#saveLabel");
    if (lbl) lbl.textContent = S.saving ? "保存中…" : S.dirty ? "保存" : S.lastSaved ? "已保存" : "保存";
  }
  async function save(quiet = true) {
    if (!S.doc || !S.path) return;
    clearTimeout(S.saveTimer);
    if (S.saving) {
      await S.saving;
      if (!S.dirty) return;
    }
    const deferClean = !!(S.doc.summary_stale_dismissed && !Array.isArray(S.doc.summary_stale_dismissed_src));
    if (!deferClean) S.dirty = false;
    let conflict = false;
    const run = (async () => {
      try {
        const r = await api("save", { path: S.path, doc: S.doc, base_rev: S.rev || 0, force: !!S.forceSave });
        if (r.conflict) {
          S.dirty = true;
          conflict = true;
          return;
        }
        S.rev = r.rev;
        S.lastSaved = r.updated;
        S.docStale = !!r.stale;
        if (Array.isArray(r.summary_stale_dismissed_src)) S.doc.summary_stale_dismissed_src = r.summary_stale_dismissed_src;
        else delete S.doc.summary_stale_dismissed_src;
        if (deferClean) S.dirty = false;
        const staleChanged = "summary_outdated" in r && !!r.summary_outdated !== S.summaryOutdated;
        if ("summary_outdated" in r) S.summaryOutdated = !!r.summary_outdated;
        const changesChanged = "summary_changes" in r && r.summary_changes !== S.summaryChanges;
        if ("summary_changes" in r) S.summaryChanges = r.summary_changes;
        if (staleChanged || changesChanged) bridge3?.renderSummaryStale();
        bridge3?.syncLibFromDoc();
        if (!quiet) toast("已保存");
      } catch (e) {
        S.dirty = true;
        fail(new Error("保存失败：" + e.message));
      }
    })();
    S.saving = run;
    updateSaveLabel();
    await run;
    S.saving = null;
    updateSaveLabel();
    if (conflict) await onSaveConflict();
  }
  async function onSaveConflict() {
    if (S.closing) {
      S.dirty = false;
      return;
    }
    if (S.conflictAsking) return;
    S.conflictAsking = true;
    try {
      const reload = await showConfirm(
        "这节课刚刚被后台的自动整理更新了（字幕、课程重点等）。\n\n确定：重新打开，看自动整理的结果（你刚才没保存的修改会丢掉）\n取消：保留你现在的版本，覆盖自动整理的结果",
        { title: "文件已被后台更新", okText: "重新打开", cancelText: "保留我的版本" }
      );
      if (reload) {
        S.dirty = false;
        clearTimeout(S.saveTimer);
        await bridge3?.openPath(S.path);
      } else {
        S.forceSave = true;
        try {
          await save();
        } finally {
          S.forceSave = false;
        }
      }
    } finally {
      S.conflictAsking = false;
    }
  }
  async function flushSave() {
    await bridge3?.savePosition(true);
    if (S.dirty) await save();
    else if (S.saving) await S.saving;
    return true;
  }
  async function useVersion(which) {
    if (!S.doc) return;
    if (which === "clear") {
      if (!S.doc.segments.length) return;
      if (!await showConfirm("清空这节课的字幕？清空前会自动留一个历史版本，随时能恢复。", { okText: "清空", danger: true })) return;
      S.doc.versions = S.doc.versions || [];
      S.doc.versions.unshift({ at: (/* @__PURE__ */ new Date()).toLocaleString("zh-CN", { hour12: false }), count: S.doc.segments.length, segments: S.doc.segments });
      S.doc.versions = S.doc.versions.slice(0, 5);
      S.doc.segments = [];
      S.doc.doubts = [];
      S.undo = [];
      S.redo = [];
      renderCues();
      markDirty();
      bridge3?.updateButtons();
      return;
    }
    const idx = +which;
    const ver = S.doc.versions?.[idx];
    if (!ver) return;
    if (!await showConfirm(`恢复到 ${ver.at} 的版本（${ver.count} 句）？现在的字幕会放进历史版本里。`, { okText: "恢复" })) return;
    const cur = S.doc.segments;
    S.doc.versions.splice(idx, 1);
    if (cur.length) S.doc.versions.unshift({ at: (/* @__PURE__ */ new Date()).toLocaleString("zh-CN", { hour12: false }), count: cur.length, segments: cur });
    S.doc.versions = S.doc.versions.slice(0, 5);
    S.doc.segments = ver.segments;
    S.undo = [];
    S.redo = [];
    renderCues();
    markDirty();
    bridge3?.updateButtons();
  }
  function bindSubtitles(b) {
    bridge3 = b;
    const cues = $("#cues");
    if (!cues) return;
    cues.addEventListener("wheel", () => {
      S.userScrollAt = Date.now();
    }, { passive: true });
    cues.addEventListener("pointerdown", () => {
      S.userScrollAt = Date.now();
    });
    cues.addEventListener("click", (e) => {
      const target = e.target;
      const ss = target.closest("[data-ss]");
      if (ss) {
        const k = +(ss.closest(".sub-shot")?.dataset.sk ?? -1);
        const x = S.doc?.sub_shots?.[k];
        if (!x) return;
        if (ss.dataset.ss === "copy" || ss.dataset.ss === "save") {
          api(ss.dataset.ss === "copy" ? "shot_copy" : "shot_save", {
            path: S.path,
            t: x.t,
            crop: x.crop || null,
            marks: x.marks || null,
            name: `${S.doc.title}_${fmt(x.t).replace(/:/g, "-")}`
          }).then((r) => toast(ss.dataset.ss === "copy" ? "已复制到剪贴板" : r.path ? "已保存：" + r.path : "")).catch(fail);
          return;
        }
        if (ss.dataset.ss === "size") {
          e.stopPropagation();
          const shotEl = ss.closest(".sub-shot");
          const imgEl = shotEl?.querySelector("img");
          bridge3?.openSizeMenu(ss, {
            w: x.w || null,
            cur: imgEl ? imgEl.clientWidth : 480,
            set: (v) => {
              setShotProp(x, "w", v);
              if (shotEl) {
                shotEl.style.maxWidth = v ? `${v + 2}px` : "";
                shotEl.classList.toggle("sized", !!v);
              }
            },
            all: (w) => bridge3?.sizeAllShots(w)
          });
          return;
        }
        moveSubShot(k, ss.dataset.ss);
        return;
      }
      const simg = target.closest(".sub-shot img");
      if (simg?.src) {
        bridge3?.showLightbox(simg.src);
        return;
      }
      const ts = target.closest(".ts, .tslink");
      if (ts) {
        const t = ts.dataset.t != null ? +ts.dataset.t : S.doc.segments[+(ts.closest(".cue")?.dataset.i ?? -1)]?.start;
        if (t != null) bridge3?.seek(t, true);
        return;
      }
      const db = target.closest("[data-doubt]");
      if (db) {
        const i = +(db.closest(".cue")?.dataset.i ?? -1);
        if (db.dataset.doubt === "play") playLoop(i);
        else resolveDoubt(i);
        return;
      }
      const act = target.closest("[data-act]");
      if (act) {
        const i = +(act.closest(".cue")?.dataset.i ?? -1);
        cueAction(act.dataset.act, i);
        return;
      }
      const cue = target.closest(".cue");
      if (cue && !target.closest(".cue-tools, [data-act], [data-doubt], [data-ss]") && !(getSelection()?.toString() || "")) {
        const i = +(cue.dataset.i ?? -1);
        const seg = S.doc?.segments?.[i];
        if (seg) bridge3?.seek(seg.start, true);
      }
    });
    cues.addEventListener("focusin", (e) => {
      const el = e.target.closest(".src, .tr");
      if (!el) return;
      S.editing = el;
      const i = +(el.closest(".cue")?.dataset.i ?? -1);
      const seg = S.doc?.segments?.[i];
      if (seg) {
        const raw = el.classList.contains("src") ? seg.text : seg.tr || "";
        if (el.querySelector("mark")) el.textContent = raw;
        el.dataset.before = raw;
      }
      el.dataset.snap = "0";
    });
    cues.addEventListener("focusout", (e) => {
      const el = e.target.closest(".src, .tr");
      if (el) {
        if (el.classList.contains("src") && el.dataset.before !== void 0) {
          const i = +(el.closest(".cue")?.dataset.i ?? -1);
          recordFix(S.doc, S.doc?.segments?.[i], el.dataset.before, el.textContent || "", "manual");
          delete el.dataset.before;
        }
        if (S.searchQuery) {
          const i = +(el.closest(".cue")?.dataset.i ?? -1);
          const seg = S.doc?.segments?.[i];
          if (seg) highlightPlainText(el, el.classList.contains("src") ? seg.text : seg.tr || "", S.searchQuery);
        }
      }
      if (S.editing === el) S.editing = null;
    });
    cues.addEventListener("input", (e) => {
      const el = e.target.closest(".src, .tr");
      if (!el) return;
      if (el.dataset.snap !== "1") {
        snapshot();
        el.dataset.snap = "1";
      }
      const i = +(el.closest(".cue")?.dataset.i ?? -1);
      const seg = S.doc?.segments?.[i];
      if (!seg) return;
      if (el.classList.contains("src")) seg.text = el.textContent || "";
      else seg.tr = el.textContent || "";
      markDirty();
    });
    cues.addEventListener("keyup", (e) => {
      const el = e.target.closest(".src, .tr");
      if (el) lastCaret = { i: +(el.closest(".cue")?.dataset.i ?? -1), field: el.classList.contains("src") ? "src" : "tr", pos: caretOffset(el) };
    });
    cues.addEventListener("mouseup", (e) => {
      const el = e.target.closest(".src, .tr");
      if (el) lastCaret = { i: +(el.closest(".cue")?.dataset.i ?? -1), field: el.classList.contains("src") ? "src" : "tr", pos: caretOffset(el) };
    });
    $("#btnUndo").onclick = () => undo();
    const btnRedo = $("#btnRedo");
    if (btnRedo) btnRedo.onclick = () => redo();
    $("#btnDoubts").onclick = nextDoubt;
    $("#btnSubShot").onclick = () => {
      if (!S.job) insertSubShot();
    };
    $("#optReviewed").onchange = (e) => {
      if (S.doc) {
        S.doc.reviewed = e.target.checked;
        markDirty();
      }
    };
  }

  // src/modules/player.ts
  var bridge4 = null;
  var posAt = 0;
  var cueFollowFrame = 0;
  var lastOverlayKey = "";
  function resetOverlayCache() {
    lastOverlayKey = "";
  }
  function savePosition(force = false) {
    const v = $("#video");
    if (!v || !S.path || S.resumePending || !v.getAttribute("src") || !isFinite(v.duration) || !v.duration) {
      return Promise.resolve();
    }
    const now = Date.now();
    if (!force && now - posAt < 5e3) return Promise.resolve();
    posAt = now;
    const t = v.currentTime > v.duration - 3 ? 0 : v.currentTime;
    bridge4?.patchLibDomOnly(S.path, { pos: t, duration: v.duration });
    return api("position", { path: S.path, t, d: v.duration }).catch(() => {
    });
  }
  function setupPlayer(d) {
    const v = $("#video");
    const audio = !d.info.has_video;
    $("#playerWrap").classList.toggle("audio", audio);
    $("#audioCover").hidden = !audio;
    $("#audioName").textContent = d.doc.title;
    S.srcSeq = (S.srcSeq || 0) + 1;
    v.removeAttribute("src");
    v.load();
    resetOverlayCache();
    applyLayout();
    if (d.src) setSource(d.src);
  }
  function setSource(src) {
    const v = $("#video");
    const seq = S.srcSeq = (S.srcSeq || 0) + 1;
    const path = S.path;
    S.resumePending = S.resumeAt > 3;
    v.src = src;
    v.playbackRate = +($("#speed")?.value || 1);
    v.addEventListener("loadedmetadata", () => {
      if (seq !== S.srcSeq || S.path !== path) return;
      const j = S.jumpTo;
      if (j && S.path && j.path === S.path.toLowerCase()) {
        S.jumpTo = null;
        S.resumePending = false;
        v.currentTime = Math.min(j.t, Math.max(0, (v.duration || j.t) - 1));
        v.play().catch(() => {
        });
        return;
      }
      const t = S.resumeAt;
      if (S.resumePending && t < (v.duration || 0) - 3) {
        v.currentTime = t;
        toast(`从上次的 ${fmt(t)} 继续`, {
          action: { label: "从头播放", run: () => {
            v.currentTime = 0;
            savePosition(true);
          } },
          ms: 6e3
        });
      }
      S.resumePending = false;
    }, { once: true });
  }
  var FOLLOW_KEEP = 3;
  function followCue(i) {
    const box = $("#cues");
    if (!box) return;
    const el = ensureCueRendered(i);
    if (!el) return;
    const B = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const below = cueEl(Math.min(i + FOLLOW_KEEP, S.doc.segments.length - 1)) || el;
    if (r.top >= B.top && r.bottom <= B.bottom && below.getBoundingClientRect().bottom <= B.bottom) return;
    const top = cueEl(Math.max(0, i - FOLLOW_KEEP + 1)) || el;
    const preferred = top.getBoundingClientRect().top - B.top - 4;
    const ensureVisible = r.height <= B.height - 8 ? r.bottom - B.bottom + 4 : r.top - B.top - 4;
    box.scrollTo({ top: box.scrollTop + Math.max(preferred, ensureVisible), behavior: "smooth" });
  }
  function refollowActiveCue() {
    const v = $("#video");
    const box = $("#cues");
    if (!v || !box || v.paused || !S.settings?.follow || isEditing() || Date.now() - S.userScrollAt < 2500 || cueFollowFrame) return;
    cueFollowFrame = requestAnimationFrame(() => {
      cueFollowFrame = 0;
      if (v.paused || !S.settings?.follow || isEditing()) return;
      const behavior = box.style.scrollBehavior;
      box.style.scrollBehavior = "auto";
      updateActive(true);
      box.style.scrollBehavior = behavior;
    });
  }
  function updateLoopHint() {
    const on = $("#optLoop")?.checked;
    const seg = on && S.doc && S.loopIdx != null ? S.doc.segments[S.loopIdx] : null;
    const text2 = !on ? "" : seg ? `正在循环 ${fmt(seg.start)} 这一句` : "单句循环已打开";
    const h = $("#loopHint");
    if (!h) return;
    if (h.textContent !== text2) h.textContent = text2;
    h.hidden = !on;
  }
  function updateActive(force = false, preservePlayback = false) {
    if (!S.doc) return;
    const v = $("#video");
    const t = v.currentTime || 0;
    const segs = S.doc.segments || [];
    let i = findIndex(t);
    if ($("#optLoop")?.checked && S.loopIdx != null && segs[S.loopIdx] && !v.paused) {
      const seg = segs[S.loopIdx];
      if (t >= seg.end - 0.03 || t < seg.start - 0.5) {
        v.currentTime = seg.start;
        return;
      }
      i = S.loopIdx;
    }
    if (i !== S.active || force) {
      const old = cueEl(S.active);
      if (old) old.classList.remove("active");
      S.active = i;
      const el = cueEl(i) || (!preservePlayback && S.settings?.follow && !v.paused ? ensureCueRendered(i) : null);
      if (el) {
        el.classList.add("active");
        const recentlyScrolled = Date.now() - S.userScrollAt < 2500;
        if (S.settings?.follow && !isEditing() && !recentlyScrolled && !v.paused && !preservePlayback) {
          followCue(i);
        }
      }
    }
    updateLoopHint();
    if (S.settings?.overlay) {
      const seg = segs[i];
      const show = !!(seg && t <= seg.end + 0.6);
      const srcText = show ? seg.text || "" : "";
      const trText = show && S.settings.show_tr && seg.tr ? seg.tr : "";
      const key = `${i}|${show ? 1 : 0}|${srcText}|${trText}`;
      if (key !== lastOverlayKey) {
        lastOverlayKey = key;
        const ov = $("#overlay");
        ov.textContent = "";
        if (show) {
          ov.appendChild(document.createTextNode(srcText));
          if (trText) {
            const sp = document.createElement("span");
            sp.className = "o-tr";
            sp.textContent = trText;
            ov.appendChild(sp);
          }
        }
      }
    } else if (lastOverlayKey) {
      lastOverlayKey = "";
      const ov = $("#overlay");
      if (ov) ov.textContent = "";
    }
  }
  function seek(t, play = false) {
    const v = $("#video");
    if (!v || !v.getAttribute("src")) return;
    v.currentTime = Math.max(0, t + 0.01);
    if (play) v.play().catch(() => {
    });
    setTimeout(() => updateActive(true), 30);
  }
  async function openPath(path) {
    if (S.job && !(S.jobInfo && S.jobInfo.id === S.job && S.jobInfo.detachable)) {
      toast("这个任务做完前不能切换（只要几十秒），请稍等或点上方的「取消」", { error: true });
      return;
    }
    const seq = S.openSeq = (S.openSeq || 0) + 1;
    if (S.chatAbort && S.chatAbort.isChat) {
      try {
        S.chatAbort.abort();
      } catch (_) {
      }
      S.chatAbort = null;
    }
    const BOOK_RE = window.BOOK_FILE_RE;
    const want = BOOK_RE.test(path) ? "book" : "course";
    if (S.view !== want) bridge4?.switchView(want);
    try {
      await bridge4?.flushSave();
      if (seq !== S.openSeq) return;
      const d = await api("open", { path });
      if (seq !== S.openSeq) return;
      if (S.job && S.jobInfo && S.jobInfo.path !== d.path) {
        S.detached.set(S.job, S.jobInfo);
        if (S.jobInfo.label !== "正在准备播放…") {
          toast(`《${S.jobInfo.title}》的「${S.jobInfo.label.replace(/[…\s]+$/, "").replace(/中$/, "")}」会在后台接着做，做完会提示你`, { ms: 7e3 });
        }
        S.job = null;
        S.chatAbort = null;
        bridge4?.updateButtons();
      }
      bridge4?.stopTts();
      if (d.kind === "book") {
        bridge4?.openBook(d);
        return;
      }
      bridge4?.setMode("media");
      S.resumeAt = d.position || 0;
      S.path = d.path;
      S.doc = d.doc;
      S.info = d.info;
      S.undo = [];
      S.redo = [];
      S.sumUndo = [];
      S.sumRedo = [];
      S.searchQuery = "";
      S.hits = [];
      S.hitPos = -1;
      const searchEl = $("#search");
      if (searchEl) searchEl.value = "";
      const searchCnt = $("#searchCount");
      if (searchCnt) searchCnt.textContent = "";
      syncUndoButtons();
      S.active = -1;
      S.dirty = false;
      bridge4?.revealInLibrary(d.path);
      $("#optLoop").checked = false;
      S.loopIdx = null;
      updateLoopHint();
      S.docStale = (bridge4?.libFiles() || []).some((it) => it.stale && it.path.toLowerCase() === d.path.toLowerCase());
      S.lastSaved = d.doc.updated || null;
      S.rev = d.doc.rev || 0;
      S.summaryChanges = d.summary_changes || 0;
      S.summaryOutdated = !!d.summary_outdated;
      S.pending = d.pending || [];
      S.noSummary = !!d.no_summary;
      S.folderAsr = d.folder_asr || "";
      $("#btnUndo").disabled = true;
      $("#empty").hidden = true;
      $("#stageMain").hidden = false;
      $("#fileTitle").textContent = d.doc.title;
      $("#fileTitle").title = d.path;
      document.title = `${d.doc.title} - 猛人学习`;
      if (bridge4?.isSummaryEditing()) bridge4.toggleSummaryEdit(false);
      setupPlayer(d);
      bridge4?.renderTeacherSelect();
      renderCues();
      bridge4?.renderSummary();
      bridge4?.renderChat();
      bridge4?.updateButtons();
      updateSaveLabel();
      $("#optReviewed").checked = !!S.doc.reviewed;
      bridge4?.renderLibrary();
      bridge4?.busyNotice(d);
      if (d.convert_job) {
        bridge4?.runJob(d.convert_job, "正在准备播放…", {
          onDone: (job) => setSource(job.result.src),
          detachable: true,
          quiet: true
        });
      }
    } catch (e) {
      if (seq === S.openSeq) fail(e);
    }
  }
  function bindPlayer(b) {
    bridge4 = b;
    const v = $("#video");
    if (!v) return;
    v.addEventListener("timeupdate", () => {
      updateActive();
      savePosition();
    });
    v.addEventListener("pause", () => savePosition(true));
    v.addEventListener("ended", () => {
      savePosition(true);
    });
    v.addEventListener("seeked", () => updateActive(true));
    $("#speed").onchange = (e) => {
      v.playbackRate = +e.target.value;
    };
    $("#optFollow").onchange = (e) => {
      S.settings.follow = e.target.checked;
      savePrefs();
    };
    $("#optTr").onchange = (e) => {
      S.settings.show_tr = e.target.checked;
      applyLayout();
      savePrefs();
    };
    $("#optOverlay").onchange = (e) => {
      S.settings.overlay = e.target.checked;
      resetOverlayCache();
      applyLayout();
      savePrefs();
      updateActive(true);
    };
    $("#optLoop").onchange = (e) => {
      const on = e.target.checked;
      S.loopIdx = on ? S.active >= 0 ? S.active : Math.max(0, findIndex(v.currentTime || 0)) : null;
      updateLoopHint();
    };
    $("#loopHint").onclick = () => {
      $("#optLoop").checked = false;
      S.loopIdx = null;
      updateLoopHint();
    };
  }

  // src/modules/library.ts
  var BOOK_EXTS = ["pdf", "docx", "doc", "epub", "mobi", "azw3", "azw", "pptx", "ppt", "txt", "md"];
  var BOOK_FILE_RE = new RegExp(`\\.(${BOOK_EXTS.join("|")})$`, "i");
  var bridge5 = null;
  var patchLibTimer = null;
  var libSelectedOriginals = /* @__PURE__ */ new Map();
  var normLibPath = (p) => String(p || "").toLowerCase();
  function pruneLibSelection() {
    if (!S.libSelected.size) {
      libSelectedOriginals.clear();
      return;
    }
    const q = ($("#libSearch")?.value || "").trim().toLowerCase();
    const visible = new Set(
      libFiles().filter((it) => kindOf(it) === libKind() && itemMatchFilter(it) && (!q || String(it.path || it.name || "").toLowerCase().includes(q))).map((it) => normLibPath(it.path))
    );
    for (const k of [...S.libSelected]) {
      if (!visible.has(k)) {
        S.libSelected.delete(k);
        libSelectedOriginals.delete(k);
      }
    }
  }
  var libKind = () => S.view === "book" ? "book" : "media";
  var kindOf = (it) => it.kind || (BOOK_FILE_RE.test(it.path) ? "book" : "media");
  function libFiles(nodes = S.lib) {
    const out = [];
    for (const n of nodes || []) {
      if (n.type === "folder") out.push(...libFiles(n.children));
      else out.push(n);
    }
    return out;
  }
  function libNode(path, nodes = S.lib) {
    const p = (path || "").toLowerCase();
    for (const n of nodes || []) {
      if (n.path.toLowerCase() === p) return n;
      if (n.type === "folder") {
        const f = libNode(path, n.children);
        if (f) return f;
      }
    }
    return null;
  }
  function insideDir(file, dir) {
    const a = (file || "").toLowerCase().replace(/[\\/]+$/, "");
    const b = (dir || "").toLowerCase().replace(/[\\/]+$/, "");
    return !!a && !!b && a.startsWith(b + "\\");
  }
  function libAsr(path) {
    let found = "";
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (n.type !== "folder" || !insideDir(path, n.path)) continue;
        if (n.asr) found = n.asr;
        walk(n.children);
      }
    };
    walk(S.lib);
    return found;
  }
  function asrDefault(lang) {
    return lang === "en" ? S.settings.asr_en : S.folderAsr || S.settings.asr_zh;
  }
  function libNoSummary(path) {
    let no = false;
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (n.type !== "folder" || !insideDir(path, n.path)) continue;
        if (n.summary === "off") no = true;
        else if (n.summary === "on") no = false;
        walk(n.children);
      }
    };
    walk(S.lib);
    return no;
  }
  var STEP_LABEL = {
    transcribe: "生成字幕",
    correct: "AI 校对",
    frames: "找关键帧（已去掉）",
    recheck: "用画面复核存疑句（已去掉）",
    translate: "翻译",
    summary: "课程重点",
    review: "查漏补缺",
    terms: "新术语",
    chapters: "分章",
    organize: "逐章整理",
    overview: "全书总览"
  };
  function pendingTag(it) {
    const left = it.pending || [];
    const done = it.book ? it.book.total && it.book.done === it.book.total : it.summary || it.no_summary && it.subs;
    if (!done || !left.length) return "";
    return `<span class="tag warn" title="一键整理还差：${left.map((n) => STEP_LABEL[n] || n).join("、")}">未整理完</span>`;
  }
  function itemMatchFilter(it) {
    const f = S.libFilter || "all";
    if (f === "all") return true;
    if (f === "unorganized") return it.book ? !(it.book.done > 0) : !it.subs && !it.summary;
    if (f === "unreviewed") return !it.reviewed && (!!it.subs || (it.doubts || 0) > 0);
    if (f === "done") return it.book ? it.book.total > 0 && it.book.done === it.book.total : !!it.reviewed || !!it.clipped;
    return true;
  }
  function itemHTML(it, depth = 0, parent = "") {
    const tags = [];
    if (it.book) tags.push(`<span class="tag ${it.book.done ? "ok" : ""}">整理 ${it.book.done}/${it.book.total}</span>`);
    if (it.subs) tags.push(`<span class="tag ok" title="这节课的字幕有 ${it.subs} 句">字幕 ${it.subs} 句</span>`);
    if (it.doubts && !it.reviewed) tags.push(`<span class="tag warn" title="AI 校对标出 ${it.doubts} 句存疑">存疑 ${it.doubts}</span>`);
    const summaryOutdated = it.summary_outdated == null ? !it.summary_stale_dismissed && (it.summary_changes || 0) >= SUMMARY_STALE_AT : it.summary_outdated;
    if (it.summary) {
      tags.push(summaryOutdated ? `<span class="tag warn" title="生成课程重点之后，字幕又改了 ${it.summary_changes} 句">重点待更新</span>` : '<span class="tag acc">重点</span>');
    }
    if (pendingTag(it)) tags.push(pendingTag(it));
    if (bgTag(it)) tags.push(bgTag(it));
    if (it.reviewed) tags.push('<span class="tag ok">已校对</span>');
    if (it.clipped) {
      tags.push(it.stale ? '<span class="tag warn" title="剪藏后又改过，再剪藏一次才会更新 Obsidian">待更新剪藏</span>' : '<span class="tag" title="Obsidian 里的笔记和软件里的内容一致">已剪藏</span>');
    }
    if (it.pos && it.duration) tags.push(`<span class="lib-pos-txt">看到 ${fmt(it.pos)}</span>`);
    const pct = it.pos && it.duration ? Math.min(100, it.pos / it.duration * 100) : 0;
    const dot = it.clipped && !it.stale ? "done" : it.subs || it.book && it.book.done ? "has" : "";
    const checked = S.libSelected.has(normLibPath(it.path)) ? " checked" : "";
    const active2 = S.path && it.path.toLowerCase() === S.path.toLowerCase() ? " active" : "";
    return `<div class="lib-item${active2}${checked ? " selected" : ""}" data-open="${esc(it.path)}" title="${esc(it.path)}"
    draggable="true" data-drag="${esc(it.path)}" data-parent="${esc(parent)}" data-fname="${esc(it.fname || "")}" data-num="${it.num ? 1 : 0}" style="--depth:${depth}">
    ${S.libSelectMode ? `<input type="checkbox" class="lib-chk"${checked}>` : ""}
    <i class="dot ${dot}"></i><div class="lib-name">${esc(it.name)}</div>
    ${tags.length ? `<div class="lib-meta">${tags.join("")}</div>` : ""}
    ${pct ? `<div class="lib-prog"><i style="width:${pct.toFixed(1)}%"></i></div>` : ""}</div>`;
  }
  function kindCount(n) {
    if (n.type !== "folder") return kindOf(n) === libKind() && itemMatchFilter(n) ? 1 : 0;
    return n.children.reduce((s, c) => s + kindCount(c), 0);
  }
  function libMatch(n, q, chain) {
    if (n.type === "folder") {
      if (!kindCount(n) && !(n.top && (!n.count || n.missing) && S.libFilter === "all")) return false;
      if (!q) return true;
      return (chain + " " + n.name).toLowerCase().includes(q) || n.children.some((c) => libMatch(c, q, chain + " " + n.name));
    }
    if (kindOf(n) !== libKind() || !itemMatchFilter(n)) return false;
    return !q || (chain + " " + n.name).toLowerCase().includes(q);
  }
  function folderHTML(n, depth, parent, q, chain) {
    const kids = n.children.filter((c) => libMatch(c, q, chain + " " + n.name));
    const open = q || S.libFilter !== "all" || !n.collapsed;
    const t = n.teacher && bridge5?.teacherById(n.teacher);
    return `<div class="lib-group ${open ? "" : "collapsed"} ${n.top ? "top" : ""}">
    <div class="lib-ghead" data-folder="${esc(n.path)}" draggable="true" data-drag="${esc(n.path)}" data-parent="${esc(parent)}"
      data-fname="${esc(n.fname || "")}" data-num="${n.num ? 1 : 0}" style="--depth:${depth}" title="${esc(n.path)}">
      <svg class="caret" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
      <span class="lib-gname">${esc(n.name)}</span>
      ${t ? `<span class="lib-gteacher" title="这个文件夹的课用这位老师的术语表">${esc(t.name)}</span>` : ""}
      ${n.summary === "off" ? '<span class="lib-gteacher" title="这个文件夹的课不写课程重点">不写重点</span>' : n.summary === "on" ? '<span class="lib-gteacher" title="上层设了不写课程重点，这个文件夹单独设成要写">写重点</span>' : ""}
      ${n.asr ? `<span class="lib-gteacher" title="这个文件夹的中文课用${n.asr === "doubao" ? "豆包语音" : "本机识别"}生成字幕">${n.asr === "doubao" ? "豆包" : "本机识别"}</span>` : ""}
      <span class="lib-gcount">${kindCount(n)}</span>
      <button class="lib-more" data-more="${esc(n.path)}" title="更多">⋯</button>
    </div>
    ${n.missing ? `<div class="lib-missing" style="--depth:${depth}">找不到这个文件夹，可能被移动或删除了</div>` : ""}
    <div class="lib-items">${kids.map((c) => nodeHTML(c, depth + 1, n.path, q, chain + " " + n.name)).join("") || (n.missing ? "" : `<div class="lib-missing muted" style="--depth:${depth + 1}">${n.count ? libKind() === "book" ? "这里没有匹配的书和文档" : "这里没有匹配的课程" : "没有音视频和文档"}</div>`)}</div>
  </div>`;
  }
  function nodeHTML(n, depth, parent, q, chain) {
    return n.type === "folder" ? folderHTML(n, depth, parent, q, chain) : itemHTML(n, depth, parent);
  }
  function revealInLibrary(path) {
    let changed = false;
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (n.type !== "folder" || !insideDir(path, n.path)) continue;
        if (n.collapsed) {
          n.collapsed = false;
          changed = true;
          api("library_set", { path: n.path, collapsed: false }).catch(() => {
          });
        }
        walk(n.children);
      }
    };
    walk(S.lib);
    if (changed) renderLibrary();
  }
  function renderLibrary() {
    const searchEl = $("#libSearch");
    const q = (searchEl?.value || "").trim().toLowerCase();
    const body = $("#libBody");
    if (!body) return;
    pruneLibSelection();
    if (S.libError && !S.lib.length) {
      body.innerHTML = `<div class="lib-empty">媒体库暂时读不出来：<br>${esc(S.libError)}<br>点上面的「刷新」重试。</div>`;
      syncBatchBar();
      return;
    }
    if (!S.lib.length) {
      body.innerHTML = '<div class="lib-empty">还没有添加文件。<br>点上面的 <b>＋文件夹</b> 一次加入整个文件夹（含子文件夹）里的视频、音频和文档，以后点哪个看哪个。</div>';
      syncBatchBar();
      return;
    }
    const scroll = body.scrollTop;
    body.innerHTML = S.lib.filter((n) => libMatch(n, q, "")).map((n) => nodeHTML(n, 0, "", q, "")).join("") || `<div class="lib-empty">${q || S.libFilter !== "all" ? "没有找到匹配的文件。" : libKind() === "book" ? "媒体库里还没有书。<br>加进来的文件夹里的 PDF、Word、EPUB、MOBI、PPT 会列在这里；也可以点上面的 <b>＋文件</b> 单独加一本。" : "媒体库里还没有视频、音频。<br>加进来的文件夹里的视频、音频会列在这里。"}</div>`;
    body.scrollTop = scroll;
    syncBatchBar();
  }
  function syncBatchBar() {
    const bar = $("#libBatchBar");
    if (!bar) return;
    bar.hidden = !S.libSelectMode;
    const cnt = $("#libSelCount");
    if (cnt) cnt.textContent = `已选 ${S.libSelected.size} 项`;
    const btn = $("#btnLibBatchQueue");
    if (btn) btn.disabled = S.libSelected.size === 0;
  }
  function patchLibDomOnly(path, patch) {
    if (!path) return;
    const p = path.toLowerCase();
    for (const it of libFiles()) {
      if (it.path.toLowerCase() === p) Object.assign(it, patch);
    }
    const el = $$("#libBody .lib-item").find((e) => (e.dataset.open || "").toLowerCase() === p);
    if (!el) return;
    const pct = patch.pos && patch.duration ? Math.min(100, patch.pos / patch.duration * 100) : 0;
    let prog = $(".lib-prog", el);
    if (pct > 0) {
      if (!prog) {
        prog = document.createElement("div");
        prog.className = "lib-prog";
        prog.innerHTML = "<i></i>";
        el.appendChild(prog);
      }
      const bar = $("i", prog);
      if (bar) bar.style.width = `${pct.toFixed(1)}%`;
    } else if (prog) {
      prog.remove();
    }
    let posSpan = $(".lib-pos-txt", el);
    if (patch.pos && patch.duration) {
      if (!posSpan) {
        let meta = $(".lib-meta", el);
        if (!meta) {
          meta = document.createElement("div");
          meta.className = "lib-meta";
          el.appendChild(meta);
        }
        posSpan = document.createElement("span");
        posSpan.className = "lib-pos-txt";
        meta.appendChild(posSpan);
      }
      posSpan.textContent = `看到 ${fmt(patch.pos)}`;
    } else if (posSpan) {
      posSpan.remove();
    }
  }
  function patchLib(path, patch, later = false) {
    if (!path) return;
    const p = path.toLowerCase();
    for (const it of libFiles()) if (it.path.toLowerCase() === p) Object.assign(it, patch);
    clearTimeout(patchLibTimer);
    if (later) patchLibTimer = setTimeout(renderLibrary, 800);
    else renderLibrary();
  }
  function syncLibFromDoc() {
    if (!S.doc || !S.path) return;
    if (S.doc.kind === "book") {
      const chs = S.doc.chapters || [];
      patchLib(S.path, { book: { done: chs.filter((c) => (c.md || "").trim()).length, total: chs.length }, clipped: !!S.doc.clip, pending: S.pending || [] });
      return;
    }
    patchLib(S.path, {
      subs: S.doc.segments.length,
      summary: !!(S.doc.summary || "").trim(),
      clipped: !!S.doc.clip,
      stale: !!S.docStale,
      reviewed: !!S.doc.reviewed,
      duration: S.doc.duration,
      doubts: (S.doc.doubts || []).length,
      summary_changes: S.summaryChanges || 0,
      summary_outdated: S.summaryOutdated,
      pending: S.pending || []
    });
  }
  async function loadLibrary(groups) {
    if (groups) {
      S.lib = groups;
      S.libError = "";
    } else {
      try {
        const r = await api("library");
        S.lib = r.groups;
        S.libError = "";
      } catch (e) {
        S.libError = e.message || String(e);
        if (!S.lib.length) fail(e);
      }
    }
    renderLibrary();
    applyAreaText();
    if (S.path && S.mode !== "book") {
      const cur = libFiles().find((it) => it.path.toLowerCase() === S.path.toLowerCase());
      if (cur) S.docStale = !!cur.stale;
    }
  }
  function folderMenu(path, x, y) {
    const n = libNode(path);
    if (!n || !bridge5) return;
    showCtx(x, y, `<div class="menu-label">这个文件夹的老师 / 术语表</div>
    <select data-a="teacher">${bridge5.teacherOptions(n.teacher, n.top ? "不指定" : "不指定（沿用上一层）")}</select>
    <div class="menu-label">生成字幕用（这里的中文课）</div>
    <select data-a="asr">${[["", n.top ? "按设置里的默认" : "沿用上一层"], ["local", "本机识别（免费）"], ["doubao", "豆包语音（术语多的课）"]].map(([v, t]) => `<option value="${v}" ${v === (n.asr || "") ? "selected" : ""}>${t}</option>`).join("")}</select>
    <button class="menu-item" data-a="bgall" title="定好整理规则，把这个文件夹里没整理完的课排进后台整理">整个文件夹排进后台整理…</button>
    <button class="menu-item" data-a="nosum">${n.no_summary ? "✓ " : ""}这里的课不写课程重点</button>
    <button class="menu-item" data-a="rename">重命名…</button>
    <button class="menu-item" data-a="rescan">重新扫描</button>
    <button class="menu-item" data-a="reveal">在资源管理器中打开</button>
    <button class="menu-item" data-a="distill">用这个文件夹的课蒸馏一位老师…</button>
    ${n.top ? '<button class="menu-item danger" data-a="remove">从媒体库移除（不删除文件）</button>' : ""}`, (m) => {
      $("[data-a=distill]", m).onclick = () => {
        hideCtx();
        bridge5?.switchView("mentor");
        bridge5?.openDistill({ folder: n.path, name: n.name });
      };
      $("[data-a=teacher]", m).onchange = async (e) => {
        n.teacher = e.target.value;
        hideCtx();
        await api("library_set", { path: n.path, teacher: n.teacher });
        renderLibrary();
        toast(n.teacher ? "已设置：这个文件夹和它下面没单独绑定的文件夹，里面的课都用这位老师的术语表" : n.top ? "已取消绑定" : "已取消绑定，沿用上一层文件夹的设置");
      };
      $("[data-a=asr]", m).onchange = async (e) => {
        const v = e.target.value;
        hideCtx();
        try {
          await loadLibrary((await api("library_set", { path: n.path, asr: v, refresh: true })).groups);
        } catch (err) {
          fail(err);
          return;
        }
        if (S.path && insideDir(S.path, n.path)) S.folderAsr = libAsr(S.path);
        toast(v ? `「${n.name}」里的中文课以后用${v === "doubao" ? "豆包语音" : "本机识别"}生成字幕` : `「${n.name}」恢复成默认识别方式`, { ms: 6e3 });
      };
      $("[data-a=bgall]", m).onclick = () => {
        hideCtx();
        openFolderBg(n);
      };
      $("[data-a=nosum]", m).onclick = async () => {
        hideCtx();
        const off = !n.no_summary;
        try {
          await loadLibrary((await api("library_set", { path: n.path, no_summary: off, refresh: true })).groups);
        } catch (e) {
          fail(e);
          return;
        }
        if (S.path && insideDir(S.path, n.path)) S.noSummary = libNoSummary(S.path);
        toast(off ? `「${n.name}」里的课以后不写课程重点` : `「${n.name}」里的课以后照常写课程重点`, { ms: 6e3 });
      };
      $("[data-a=rename]", m).onclick = () => {
        hideCtx();
        renameNode(n);
      };
      $("[data-a=rescan]", m).onclick = () => {
        hideCtx();
        loadLibrary();
      };
      $("[data-a=reveal]", m).onclick = () => {
        hideCtx();
        api("reveal", { target: n.path });
      };
      const rm = $("[data-a=remove]", m);
      if (rm) {
        rm.onclick = async () => {
          hideCtx();
          if (await showConfirm(`从媒体库移除「${n.name}」？
不会删除电脑上的文件。`, { okText: "移除", danger: true })) {
            loadLibrary((await api("library_remove", { kind: "folder", path: n.path })).groups);
          }
        };
      }
    });
  }
  function itemMenu(path, x, y) {
    const n = libNode(path);
    if (!n) return;
    showCtx(x, y, `<button class="menu-item" data-a="open">打开</button>
    ${bgOf(path) ? "" : '<button class="menu-item" data-a="bg">排进后台整理</button>'}
    <button class="menu-item" data-a="rename">重命名…</button>
    <button class="menu-item" data-a="reveal">在资源管理器中显示</button>
    ${n.top ? '<button class="menu-item danger" data-a="remove">从媒体库移除（不删除文件）</button>' : ""}`, (m) => {
      $("[data-a=open]", m).onclick = () => {
        hideCtx();
        bridge5?.openPath(path);
      };
      const bg = $("[data-a=bg]", m);
      if (bg) {
        bg.onclick = async () => {
          hideCtx();
          if (S.path && S.path.toLowerCase() === path.toLowerCase()) await bridge5?.flushSave();
          try {
            await bgAdd({ path });
            toast(`《${n.name}》排进后台整理了：只做还没做完的步骤，整理完会提示你`);
          } catch (e) {
            fail(e);
          }
        };
      }
      $("[data-a=rename]", m).onclick = () => {
        hideCtx();
        renameNode(n);
      };
      $("[data-a=reveal]", m).onclick = () => {
        hideCtx();
        api("reveal", { target: path });
      };
      const rm = $("[data-a=remove]", m);
      if (rm) {
        rm.onclick = async () => {
          hideCtx();
          loadLibrary((await api("library_remove", { kind: "file", path })).groups);
        };
      }
    });
  }
  var FB_DEFAULT = ["transcribe", "correct", "translate", "summary", "review", "terms"];
  async function openFolderBg(n) {
    let info;
    try {
      info = await api("folder_rule", { path: n.path });
    } catch (e) {
      fail(e);
      return;
    }
    const dlg = $("#dlgFolderBg");
    const rule = info.rule || {};
    const has = new Set(rule.steps || FB_DEFAULT.filter((s) => !(info.no_summary && (s === "summary" || s === "review"))));
    $("#fbTitle").textContent = `整个文件夹排进后台整理：${n.name}`;
    $("#fbInfo").textContent = `里面有 ${info.lessons} 节音视频${info.books ? `（另有 ${info.books} 本书 / 文档，步骤不一样，这次不排）` : ""}。` + (info.rule ? "下面是上次定的规则，可以改。" : "定好下面的规则，点「开始排队」。");
    $("#fbAsr").checked = has.has("transcribe");
    $("#fbCorrect").checked = has.has("correct");
    $("#fbTranslate").checked = has.has("translate");
    $("#fbSummary").checked = has.has("summary");
    $("#fbTerms").checked = has.has("terms");
    $("#fbTeacher").innerHTML = bridge5?.teacherOptions(info.teacher || "") || "";
    const lang = rule.lang || (bridge5?.teacherById(info.teacher) || {}).lang || S.settings.last_lang || "zh";
    $$("input[name=fbLang]").forEach((r) => {
      r.checked = r.value === lang;
    });
    const fbDbModel = $("#fbDbModel");
    const fbDbAcct = $("#fbDbAcct");
    bridge5?.fillDbPickers(fbDbModel, fbDbAcct);
    for (const [el, v] of [[fbDbModel, rule.doubao_model], [fbDbAcct, rule.doubao_account]]) {
      if (v && [...el.options].some((o) => o.value === v)) el.value = v;
    }
    const fbProv = $("#fbProvider");
    fbProv.value = info.asr || "";
    fbProv.dataset.was = info.asr || "";
    const syncDb = () => {
      const l = $("input[name=fbLang]:checked").value;
      const prov = l === "en" ? S.settings.asr_en : fbProv.value || S.settings.asr_zh;
      $("#fbDbField").hidden = !$("#fbAsr").checked || prov !== "doubao";
    };
    fbProv.onchange = syncDb;
    $("#fbAsr").onchange = syncDb;
    $$("input[name=fbLang]").forEach((r) => {
      r.onchange = syncDb;
    });
    syncDb();
    dlg.returnValue = "";
    dlg.showModal();
    dlg.onclose = () => {
      if (dlg.returnValue === "ok") startFolderBg(n);
    };
  }
  async function startFolderBg(n) {
    const steps = [];
    if ($("#fbAsr").checked) steps.push("transcribe");
    if ($("#fbCorrect").checked) steps.push("correct");
    if ($("#fbTranslate").checked) steps.push("translate");
    if ($("#fbSummary").checked) steps.push("summary", "review");
    if ($("#fbTerms").checked) steps.push("terms");
    if (!steps.length) {
      toast("没有勾选要做的步骤，没有排队", { error: true });
      return;
    }
    const inside = S.path && insideDir(S.path, n.path);
    try {
      if (inside) await bridge5?.flushSave();
      const fbProv = $("#fbProvider");
      const asrNow = fbProv.value;
      const asrWas = fbProv.dataset.was || "";
      const r = await api("bg_add_folder", Object.assign({
        path: n.path,
        steps,
        lang: $("input[name=fbLang]:checked").value,
        teacher: $("#fbTeacher").value,
        doubao_model: $("#fbDbModel").value,
        doubao_account: $("#fbDbAcct").value
      }, asrNow !== asrWas ? { asr: asrNow } : {}));
      applyBg(r.items, r.paused);
      if (!S.bgPaused) pollBg();
      await loadLibrary();
      if (inside) S.noSummary = libNoSummary(S.path);
      const more = [
        r.done ? `${r.done} 节已经按这个规则整理完` : "",
        r.busy ? `${r.busy} 节本来就在排队或正在整理` : "",
        r.books ? `${r.books} 本书 / 文档不排` : "",
        r.errors ? `${r.errors} 节读不出字幕文件，跳过了（详见日志）` : ""
      ].filter(Boolean).join("，");
      toast(r.added ? `「${n.name}」排进后台整理 ${r.added} 节，一节一节做，可以照常看课、校对。${more ? more + "。" : ""}` : `「${n.name}」里没有要整理的课${more ? "：" + more : ""}`, { ms: 1e4, error: !!r.errors && !r.added });
    } catch (e) {
      fail(e);
    }
  }
  async function renameNode(n, suggested) {
    const isDir = n.type === "folder";
    const cur = isDir ? n.fname || n.path.split(/[\\/]/).pop() : n.name;
    const raw = await showPrompt(
      `给这个${isDir ? "文件夹" : "文件"}改名（电脑上的${isDir ? "文件夹" : "文件"}也会改名${isDir ? "" : "，扩展名不变"}）：`,
      suggested || cur,
      { title: "重命名" }
    );
    const name = (raw || "").trim();
    if (!name || name === cur) return false;
    const affected = !!S.path && (S.path.toLowerCase() === n.path.toLowerCase() || isDir && insideDir(S.path, n.path));
    if (affected && S.job) {
      toast("这节课还有任务在进行，等它完成后再改名", { error: true });
      return false;
    }
    const oldOpen = S.path;
    if (affected) {
      await bridge5?.flushSave();
      bridge5?.releaseMedia();
    }
    try {
      const r = await api("rename", { path: n.path, name });
      S.lib = r.groups;
      renderLibrary();
      if (affected) await bridge5?.openPath(isDir ? r.path + oldOpen.slice(n.path.length) : r.path);
      toast("已改名" + (n.clipped || isDir ? "。Obsidian 里已经剪藏的笔记保留原来的文件名" : ""), { ms: 6e3 });
      return true;
    } catch (e) {
      fail(e);
      if (affected && oldOpen) await bridge5?.openPath(oldOpen);
      return false;
    }
  }
  async function addFolder() {
    try {
      toast("选择窗口里只显示文件夹，看不到里面的文件是正常的：选中要加的文件夹，点「选择文件夹」就行", { ms: 8e3 });
      let r = await api("library_add_folder");
      if (r.status === "cancel") return;
      if (r.status === "need_merge") {
        const what = [r.children.length ? `文件夹「${r.children.join("」「")}」` : "", r.files ? `${r.files} 个单独加的文件` : ""].filter(Boolean).join("和");
        const merge = await showConfirm(
          `媒体库里已经单独加了它下面的${what}。

确定：合并。按实际层级显示，原来单独加的并进这个文件夹里。
取消：重复加入。原来的不动，它们会在媒体库里出现两次。`,
          { title: "发现已添加的子项", okText: "合并", cancelText: "重复加入" }
        );
        r = await api("library_add_folder", { path: r.path, merge });
      }
      if (r.status === "exists") {
        toast("这个文件夹已经在媒体库里了");
        return;
      }
      if (r.status === "inside") {
        toast(`这个文件夹已经在「${r.parent_name}」里面了，展开它就能看到`, { ms: 6e3 });
        return;
      }
      loadLibrary(r.groups);
      if (!S.settings.sidebar) savePrefs();
      const got = [r.video ? `视频 ${r.video} 个` : "", r.audio ? `音频 ${r.audio} 个` : "", r.doc ? `文档 ${r.doc} 个` : ""].filter(Boolean).join("、");
      toast(got ? `已加入：${got}` : "这个文件夹里没有找到视频、音频或文档", { ms: 1e4 });
    } catch (e) {
      fail(e);
    }
  }
  async function addFiles() {
    try {
      const r = await api("library_add_files");
      if (!r.added?.length) return;
      loadLibrary(r.groups);
      toast(`已加入 ${r.added.length} 个文件`);
    } catch (e) {
      fail(e);
    }
  }
  function libDrag() {
    const body = $("#libBody");
    if (!body) return;
    let drag = null;
    const siblings = (parent) => $$("[data-drag]", body).filter((el) => el.dataset.parent === parent);
    const clear = () => $$(".drop-before,.drop-after", body).forEach((el) => el.classList.remove("drop-before", "drop-after"));
    body.addEventListener("dragstart", (e) => {
      const el = e.target.closest("[data-drag]");
      if (!el || ($("#libSearch")?.value || "").trim()) {
        e.preventDefault();
        return;
      }
      drag = { el, path: el.dataset.drag, parent: el.dataset.parent };
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", drag.path);
      }
    });
    body.addEventListener("dragover", (e) => {
      if (!drag) return;
      const el = e.target.closest("[data-drag]");
      clear();
      if (!el || el === drag.el || el.dataset.parent !== drag.parent) return;
      e.preventDefault();
      e.stopPropagation();
      const r = el.getBoundingClientRect();
      el.classList.add(e.clientY < r.top + r.height / 2 ? "drop-before" : "drop-after");
    });
    body.addEventListener("dragleave", (e) => {
      if (!body.contains(e.relatedTarget)) clear();
    });
    body.addEventListener("dragend", () => {
      clear();
      drag = null;
    });
    body.addEventListener("drop", async (e) => {
      if (!drag) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.target.closest("[data-drag]");
      const d = drag;
      drag = null;
      const before = el && el.classList.contains("drop-before");
      clear();
      if (!el || el === d.el || el.dataset.parent !== d.parent) return;
      const list2 = siblings(d.parent).filter((x) => x !== d.el);
      list2.splice(list2.indexOf(el) + (before ? 0 : 1), 0, d.el);
      await libReorder(d, list2);
    });
  }
  async function libReorder(d, list2) {
    const top = !d.parent;
    if (!top && d.el.dataset.num === "1") {
      const nums = list2.filter((x) => x.dataset.num === "1").map((x) => x.dataset.drag);
      const now = siblings0(d.parent).filter((x) => x.dataset.num === "1").map((x) => x.dataset.drag);
      if (nums.join("\n") !== now.join("\n")) {
        const n = libNode(d.path);
        toast("带序号的文件按序号排列。要把它排到这里，请改一下序号", { ms: 9e3 });
        if (n) await renameNode(n);
        return;
      }
    }
    const names = list2.map((x) => top ? x.dataset.drag : x.dataset.fname);
    const all = top ? S.lib : (libNode(d.parent) || {}).children || [];
    for (const n of all) {
      const name = top ? n.path : n.fname;
      if (name && !list2.some((x) => x.dataset.drag.toLowerCase() === n.path.toLowerCase())) names.push(name);
    }
    try {
      loadLibrary((await api("library_reorder", { parent: d.parent, names })).groups);
    } catch (e) {
      fail(e);
    }
  }
  var siblings0 = (parent) => $$("[data-drag]", $("#libBody")).filter((el) => el.dataset.parent === parent);
  function bindLibrary(b) {
    bridge5 = b;
    libDrag();
    $("#libAddFolder").onclick = addFolder;
    $("#btnAddFolder2").onclick = addFolder;
    $("#libAddFiles").onclick = addFiles;
    $("#libRefresh").onclick = () => loadLibrary();
    $("#libSearch").oninput = renderLibrary;
    $("#libFilters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      S.libFilter = btn.dataset.filter || "all";
      $$("#libFilters .filter-chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderLibrary();
    });
    const btnSelect = $("#btnLibSelect");
    if (btnSelect) {
      btnSelect.onclick = () => {
        S.libSelectMode = !S.libSelectMode;
        if (!S.libSelectMode) {
          S.libSelected.clear();
          libSelectedOriginals.clear();
        }
        btnSelect.classList.toggle("active", S.libSelectMode);
        renderLibrary();
      };
    }
    $("#btnLibBatchCancel")?.addEventListener("click", () => {
      S.libSelectMode = false;
      S.libSelected.clear();
      libSelectedOriginals.clear();
      $("#btnLibSelect")?.classList.remove("active");
      renderLibrary();
    });
    $("#btnLibBatchQueue")?.addEventListener("click", async () => {
      pruneLibSelection();
      const keys = [...S.libSelected];
      if (!keys.length) {
        syncBatchBar();
        return;
      }
      const paths = keys.map((k) => libSelectedOriginals.get(k) || k);
      let added = 0;
      let skipped = 0;
      const errors = [];
      let lastRes = null;
      if (S.path && paths.some((p) => normLibPath(p) === normLibPath(S.path))) {
        try {
          await bridge5?.flushSave();
        } catch (_) {
        }
      }
      for (const p of paths) {
        if (bgOf(p)) {
          skipped++;
          continue;
        }
        try {
          lastRes = await api("bg_add", { path: p });
          added++;
        } catch (e) {
          errors.push(`${p.split(/[\\/]/).pop() || p}：${e?.message || e}`);
        }
      }
      if (lastRes) {
        applyBg(lastRes.items, lastRes.paused);
        if (!lastRes.paused) pollBg();
      }
      S.libSelectMode = false;
      S.libSelected.clear();
      libSelectedOriginals.clear();
      $("#btnLibSelect")?.classList.remove("active");
      renderLibrary();
      if (errors.length && !added) {
        toast(`批量排入失败：${errors[0]}`, { error: true, ms: 7e3 });
      } else {
        const tail = [skipped ? `跳过 ${skipped} 项` : "", errors.length ? `失败 ${errors.length} 项` : ""].filter(Boolean).join("，");
        toast(
          `已将 ${added} 项排入后台整理` + (tail ? `（${tail}）` : "") + (lastRes?.paused ? "（队列已暂停）" : ""),
          { error: errors.length > 0, ms: errors.length ? 7e3 : 4e3 }
        );
      }
    });
    $("#libBody").addEventListener("click", (e) => {
      const target = e.target;
      const more = target.closest("[data-more]");
      if (more) {
        e.stopPropagation();
        const r = more.getBoundingClientRect();
        folderMenu(more.dataset.more, r.left, r.bottom + 4);
        return;
      }
      const gh = target.closest(".lib-ghead");
      if (gh) {
        const n = libNode(gh.dataset.folder);
        if (n) {
          n.collapsed = !n.collapsed;
          gh.parentElement.classList.toggle("collapsed", n.collapsed);
          api("library_set", { path: n.path, collapsed: n.collapsed }).catch(() => {
          });
        }
        return;
      }
      const it = target.closest("[data-open]");
      if (!it) return;
      const path = it.dataset.open;
      if (S.libSelectMode || e.ctrlKey) {
        if (!S.libSelectMode) {
          S.libSelectMode = true;
          $("#btnLibSelect")?.classList.add("active");
        }
        const key = normLibPath(path);
        if (S.libSelected.has(key)) {
          S.libSelected.delete(key);
          libSelectedOriginals.delete(key);
        } else {
          S.libSelected.add(key);
          libSelectedOriginals.set(key, path);
        }
        renderLibrary();
        return;
      }
      bridge5?.openPath(path);
    });
    $("#libBody").addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const target = e.target;
      const gh = target.closest(".lib-ghead");
      if (gh) {
        folderMenu(gh.dataset.folder, e.clientX, e.clientY);
        return;
      }
      const it = target.closest("[data-open]");
      if (it) itemMenu(it.dataset.open, e.clientX, e.clientY);
    });
  }

  // src/modules/summary.ts
  var bridge6 = null;
  var summaryEditing = false;
  var FIG_LINE = /^\s*!\[\[\s*画面\s*\d{1,2}:\d{2}(?::\d{2})?\s*\]\]\s*$/;
  var TS_T = String.raw`\d{1,2}:\d{2}(?::\d{2})?`;
  var TS_ONE = String.raw`\[${TS_T}(?:\s*[-–—~～]\s*${TS_T})?\]`;
  var TS_RUN = String.raw`${TS_ONE}(?:\s*[-–—~～至到、,，]\s*${TS_ONE})*`;
  var TS_STRIP = new RegExp(String.raw`[（(]\s*(?:${TS_RUN}|${TS_T}(?:\s*[-–—~～、,，]\s*${TS_T})*)\s*[）)]|[ \t]*${TS_RUN}`, "g");
  function stripTs(text2) {
    let fence = false;
    return String(text2 || "").split("\n").map((l) => {
      if (/^\s*(```|~~~)/.test(l)) {
        fence = !fence;
        return l;
      }
      return fence || FIG_LINE.test(l) ? l : l.replace(TS_STRIP, "").replace(/[ \t]+$/, "");
    }).join("\n");
  }
  function isSummaryEditing() {
    return summaryEditing;
  }
  function showLightbox(url) {
    if (!url) return;
    const lb = document.createElement("div");
    lb.className = "lightbox";
    const img = document.createElement("img");
    img.src = url;
    img.alt = "";
    lb.appendChild(img);
    lb.onclick = () => lb.remove();
    document.body.appendChild(lb);
  }
  function figTime(line) {
    const m = String(line || "").match(/^\s*!\[\[\s*画面\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\]\]\s*$/);
    if (!m) return null;
    const parts = m[1].split(":").map(Number);
    return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
  }
  var figShot = (t) => (S.doc.frames || []).filter((f) => Math.abs(f.t - t) <= 3).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
  var REDRAW_LABEL = "AI辅助理解图｜根据老师讲解和画面整理，非原画面";
  function redrawHTML(r) {
    if (!r || !r.code) return "";
    if (r.kind === "svg") return `<img class="redraw-svg" alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(r.code)}">`;
    return `<pre class="redraw-code" title="流程图代码：剪藏到 Obsidian 后会显示成图">${esc(r.code)}</pre>`;
  }
  function hydrateFigures(root) {
    if (!S.path) return;
    $$("[data-ft]", root).forEach((fig) => {
      const t = +(fig.dataset.ft || 0);
      const img = fig.querySelector("img");
      if (!img) return;
      const shot = figShot(t);
      if (shot && shot.redraw && shot.redraw.code) {
        img.outerHTML = redrawHTML(shot.redraw);
        fig.querySelector("figcaption")?.insertAdjacentHTML("beforeend", `　<b>${REDRAW_LABEL}</b>${shot.redraw.kind === "mermaid" ? "（流程图，剪藏到 Obsidian 后显示成图）" : ""}`);
        return;
      }
      const e = (S.doc.fig_edits || {})[String(t)] || {};
      if (e.w) fig.style.maxWidth = e.w + "px";
      frameUrl(shot ? shot.t : t, false, e.crop, e.marks).then((u) => {
        if (u) img.src = u;
      }).catch(() => {
      });
    });
  }
  function setFigEdit(t, k, v) {
    const key = String(t);
    const all = S.doc.fig_edits = S.doc.fig_edits || {};
    const e = setShotProp(all[key] || {}, k, v);
    if (Object.keys(e).length) all[key] = e;
    else delete all[key];
  }
  async function exportShot(kind, t, edit2) {
    edit2 = edit2 || {};
    const body = { path: S.path, t, crop: edit2.crop || null, marks: edit2.marks || null };
    try {
      if (kind === "copy") {
        await api("shot_copy", body);
        toast("已复制到剪贴板，可以直接粘贴");
      } else {
        const r = await api("shot_save", Object.assign(body, { name: `${S.doc && S.doc.title || "截图"}_${fmt(t).replace(/:/g, "-")}` }));
        if (r.path) toast("已保存：" + r.path);
      }
    } catch (e) {
      fail(e);
    }
  }
  var SIZE_PRESETS = [["小", 240], ["中", 400], ["大", 600], ["自动", 0]];
  function openSizeMenu(btn, { w, cur, set, all }) {
    const r = btn.getBoundingClientRect();
    const val = w || clamp(Math.round((cur || 480) / 10) * 10, 120, 960);
    showCtx(r.left, r.bottom + 4, `<div class="menu-label">显示大小（拖动滑块，图马上跟着变）</div>
    <div class="size-row"><input type="range" data-a="w" min="120" max="960" step="10" value="${val}"><span data-a="lab"></span></div>
    <div class="size-presets">${SIZE_PRESETS.map(([n, v]) => `<button data-p="${v}">${n}</button>`).join("")}</div>
    <button class="menu-item" data-a="all">这节课的图都用这个大小</button>`, (m) => {
      let now = w || null;
      const show = () => {
        $("[data-a=lab]", m).textContent = now ? `${now} 像素宽` : "自动";
        $$("[data-p]", m).forEach((b) => b.classList.toggle("on", +(b.dataset.p || 0) === (now || 0)));
      };
      const pick = (v) => {
        now = v || null;
        if (now) $("[data-a=w]", m).value = String(now);
        set(now);
        markDirty();
        show();
      };
      $("[data-a=w]", m).oninput = (e) => pick(+e.target.value);
      $$("[data-p]", m).forEach((b) => b.onclick = () => pick(+(b.dataset.p || 0)));
      $("[data-a=all]", m).onclick = () => {
        hideCtx();
        all(now);
        markDirty();
        toast(now ? `这节课的图都改成 ${now} 像素宽了` : "这节课的图都恢复成原来的大小了");
      };
      show();
    });
  }
  function sizeAllShots(w) {
    const ts = new Set((S.doc.summary || "").split("\n").map(figTime).filter((t) => t !== null));
    ts.forEach((t) => setFigEdit(t, "w", w));
    (S.doc.sub_shots || []).forEach((x) => setShotProp(x, "w", w));
    renderSummary();
    window.placeSubShots?.();
    window.refollowActiveCue?.();
  }
  function renderSummaryStale() {
    const n = S.summaryChanges || 0;
    const show = !!(S.doc && S.mode !== "book" && (S.doc.summary || "").trim() && S.summaryOutdated);
    const el = $("#summaryStale");
    if (el) el.hidden = !show;
    if (show) {
      $("#summaryStaleText").textContent = `生成课程重点之后，字幕又改了 ${n} 句，重点里可能还是改之前的说法。建议重新生成（不另花钱，约 1～2 分钟）。`;
    }
    bridge6?.syncLibFromDoc();
  }
  function refreshCoverage() {
    const doc = S.doc;
    if (!doc || !(doc.summary || "").trim()) return;
    api("coverage", { doc: { segments: doc.segments, summary: doc.summary } }).then((r) => {
      if (S.doc !== doc || S.chatAbort) return;
      const gaps = r.gaps.length ? `，有 ${r.gaps.length} 段没有出处（如 ${r.gaps.slice(0, 3).map((g) => fmt(g[0])).join("、")}）` : "";
      $("#summaryHint").textContent = `字幕被引用约 ${Math.round(r.ratio * 100)}%${gaps}；可以编辑，剪藏时放在笔记上半部分`;
    }).catch(() => {
    });
  }
  var sumToolsEl = null;
  var sumToolsBlock = null;
  function hideSumTools() {
    if (sumToolsEl) sumToolsEl.hidden = true;
    sumToolsBlock = null;
  }
  function renderSummary(preservePlayback = false) {
    const box = $("#summaryBox");
    if (!box) return;
    const playback = preservePlayback ? bridge6?.ttsBeforeSummaryRender?.(box) : null;
    const s = S.doc && S.doc.summary;
    S.sumEditing = false;
    hideSumTools();
    if (s) {
      safeSetHtml(box, md(s, { lines: true }));
    } else {
      box.innerHTML = `<div class="ai-empty">生成字幕后，点「生成课程重点」：<br>AI 按老师这节课的知识体系整理重点，每条标出处时间，<br>再自动对照字幕查漏补缺；剪藏时放在笔记的上半部分。</div>`;
    }
    $("#btnSummary").textContent = s ? "重新生成" : "生成课程重点";
    $("#btnCopySummary").disabled = !s;
    $("#btnEditSummary").disabled = !S.doc;
    $("#summaryHint").textContent = s ? "可以编辑；剪藏时放在笔记上半部分" : "";
    renderSummaryStale();
    bridge6?.updateButtons();
    if (s) refreshCoverage();
    hydrateFigures(box);
    $$(".shot-fig", box).forEach((fig, n) => fig.querySelector("figcaption")?.insertAdjacentHTML(
      "beforeend",
      `<span class="fig-tools tts-skip" data-n="${n}"><button data-sf="drag" title="拖动图片到其他位置">⠿ 拖动</button><button data-sf="up" title="挪到上一条重点前面">↑ 上移</button><button data-sf="down" title="挪到下一条重点后面">↓ 下移</button>${fig.querySelector(".redraw-svg, .redraw-code") ? "" : '<button data-sf="edit" title="编辑截图">✏ 编辑</button><button data-sf="copy" title="复制这张截图到剪贴板">复制</button><button data-sf="save" title="另存为这张截图">另存为</button>'}${fig.querySelector(".redraw-code") ? "" : '<button data-sf="size" title="调整大小">⇲ 大小</button>'}<button data-sf="del" title="从课程重点里删掉这张图">删除</button></span>`
    ));
    if (playback) bridge6?.ttsAfterSummaryRender?.(playback);
  }
  function keepSumViewport(box, fn, skipRange) {
    const bounds = box.getBoundingClientRect();
    const lines = (S.doc?.summary || "").split("\n");
    const anchors = $$("[data-l]", box).map((el) => {
      const spec = (el.dataset.l || "").split("-").map(Number);
      const start = spec[0] ?? 0, end = spec[1] ?? start;
      const rect = el.getBoundingClientRect();
      return { el, start, end, top: rect.top, bottom: rect.bottom, text: lines.slice(start, end + 1).join("\n") };
    }).filter((a) => a.text && a.bottom > bounds.top && a.top < bounds.bottom && (!skipRange || a.end < skipRange[0] || a.start > skipRange[1])).sort((a, b) => a.top - b.top);
    const st0 = box.scrollTop;
    fn();
    const curLines = (S.doc?.summary || "").split("\n");
    const curBlocks = sumBlocks(S.doc?.summary || "");
    const findAfter = () => {
      for (const anchor of anchors) {
        const ranges = curBlocks.filter((bk) => curLines.slice(bk.a, bk.b + 1).join("\n") === anchor.text);
        ranges.sort((x, y) => Math.abs(x.a - anchor.start) - Math.abs(y.a - anchor.start));
        for (const bk of ranges) {
          const nodes = $$(`[data-l^="${bk.a}-"]`, box);
          const match = nodes.find((n) => n.tagName === anchor.el.tagName) || nodes[0];
          if (match) return match;
        }
      }
      return null;
    };
    let targetAnchor = null;
    for (const anchor of anchors) {
      const ranges = curBlocks.filter((bk) => curLines.slice(bk.a, bk.b + 1).join("\n") === anchor.text);
      if (ranges.length) {
        targetAnchor = anchor;
        break;
      }
    }
    const behavior = box.style.scrollBehavior;
    const align = () => {
      const after = findAfter();
      box.style.scrollBehavior = "auto";
      if (after && after.isConnected && targetAnchor) box.scrollTop += after.getBoundingClientRect().top - targetAnchor.top;
      else box.scrollTop = st0;
      box.style.scrollBehavior = behavior;
    };
    align();
    const pending = $$("img", box).filter((img) => !img.complete || !img.naturalWidth);
    if (!pending.length) return;
    let left = pending.length;
    let active2 = true;
    let timer;
    const cleanup = () => {
      if (!active2) return;
      active2 = false;
      clearTimeout(timer);
      ["wheel", "touchstart", "pointerdown", "keydown"].forEach((ev) => box.removeEventListener(ev, onUser));
      pending.forEach((img) => {
        img.removeEventListener("load", onLoad);
        img.removeEventListener("error", onLoad);
      });
    };
    const onUser = () => cleanup();
    const onLoad = () => {
      if (!active2) return;
      align();
      if (!--left) cleanup();
    };
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach((ev) => box.addEventListener(ev, onUser, { passive: true }));
    pending.forEach((img) => {
      img.addEventListener("load", onLoad, { once: true });
      img.addEventListener("error", onLoad, { once: true });
    });
    timer = setTimeout(cleanup, 1200);
  }
  function sumBlocks(mdText) {
    const lines = String(mdText || "").split("\n");
    const blocks = [];
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) {
        i++;
        continue;
      }
      if (/^\s*```/.test(l)) {
        const a2 = i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) i++;
        if (i < lines.length) i++;
        blocks.push({ a: a2, b: i - 1, lines: lines.slice(a2, i), kind: "code", text: "" });
        continue;
      }
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || "")) {
        const a2 = i;
        i += 2;
        while (i < lines.length && /^\s*\|/.test(lines[i])) i++;
        blocks.push({ a: a2, b: i - 1, lines: lines.slice(a2, i), kind: "table", text: lines.slice(a2, i).join("\n") });
        continue;
      }
      if (FIG_LINE.test(l)) {
        blocks.push({ a: i, b: i, lines: [l], kind: "fig", text: "" });
        i++;
        continue;
      }
      if (/^\s*#{1,6}\s+/.test(l)) {
        blocks.push({ a: i, b: i, lines: [l], kind: "head", text: l });
        i++;
        continue;
      }
      if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(l)) {
        const a2 = i++;
        while (i < lines.length && lines[i].trim() && !/^\s*(?:[-*+]|\d+[.)])\s+|^\s*#{1,6}\s+|^\s*```|^\s*>/.test(lines[i]) && !FIG_LINE.test(lines[i])) i++;
        blocks.push({ a: a2, b: i - 1, lines: lines.slice(a2, i), kind: "list", text: lines.slice(a2, i).join("\n") });
        continue;
      }
      const a = i++;
      while (i < lines.length && lines[i].trim() && !/^\s*(?:[-*+]|\d+[.)])\s+|^\s*#{1,6}\s+|^\s*```|^\s*>/.test(lines[i]) && !FIG_LINE.test(lines[i])) i++;
      blocks.push({ a, b: i - 1, lines: lines.slice(a, i), kind: "para", text: lines.slice(a, i).join("\n") });
    }
    return blocks;
  }
  function sumBlockTimes(text2) {
    const out = [];
    for (const m of String(text2 || "").matchAll(/\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?/g)) {
      const parts = m[1].split(":").map(Number);
      if (!parts.some(isNaN)) out.push(parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1]);
    }
    return out;
  }
  function sumAnchor(mdText, t) {
    const lines = String(mdText || "").split("\n");
    let best = -1;
    let bestAt = -1;
    sumBlocks(mdText).forEach((b) => {
      const ts = sumBlockTimes(b.text).filter((x) => x <= t + 2);
      if (ts.length && Math.max(...ts) >= best) {
        best = Math.max(...ts);
        bestAt = b.b;
      }
    });
    return bestAt >= 0 ? bestAt + 1 : lines.length;
  }
  function joinBlocks(blocks) {
    const out = [];
    blocks.forEach((b, k) => {
      if (k) {
        const prev = blocks[k - 1];
        const bothList = prev.kind === "list" && b.kind === "list";
        if (!bothList) out.push("");
      }
      out.push(...b.lines);
    });
    return out.join("\n");
  }
  function pushSumUndo() {
    if (!S.doc) return;
    S.sumUndo = S.sumUndo || [];
    S.sumUndo.push({ summary: S.doc.summary || "", sum_shots: (S.doc.sum_shots || []).slice() });
    if (S.sumUndo.length > 40) S.sumUndo.shift();
    S.sumRedo = [];
    S.undoTarget = "sum";
  }
  var ITEM_RE = /^(\s*)([-*+]|\d+[.)])(\s+)(.*)$/;
  var HEAD_RE = /^(#{1,6})\s+(.*)$/;
  var lineW = (s) => (String(s).match(/^\s*/)?.[0] || "").replace(/\t/g, "    ").length;
  var sumKind = (el) => !el ? "other" : el.tagName === "LI" ? "item" : /^H[1-6]$/.test(el.tagName) ? "head" : "other";
  function sumUnitEnd(lines, l0, kind, l1) {
    if (kind === "item") {
      const w = lineW(lines[l0] || "");
      let end = l0, j = l0 + 1;
      while (j < lines.length) {
        if (!lines[j].trim()) {
          let k = j;
          while (k < lines.length && !lines[k].trim()) k++;
          if (k < lines.length && lineW(lines[k]) > w) {
            j = k;
            continue;
          }
          break;
        }
        if (lineW(lines[j]) > w) {
          end = j;
          j++;
        } else break;
      }
      return end;
    }
    if (kind === "head") {
      const hm = (lines[l0] || "").match(HEAD_RE);
      const h = hm ? hm[1].length : 2;
      let j = l0 + 1;
      while (j < lines.length) {
        const m = lines[j].match(HEAD_RE);
        if (m && m[1].length <= h) break;
        j++;
      }
      j--;
      while (j > l0 && !lines[j].trim()) j--;
      return j;
    }
    return l1;
  }
  var prevNonBlank = (lines, i) => {
    while (i >= 0 && !lines[i].trim()) i--;
    return i;
  };
  var nextNonBlank = (lines, i) => {
    while (i < lines.length && !lines[i].trim()) i++;
    return i;
  };
  function prevSibling(lines, l0) {
    const w = lineW(lines[l0] || "");
    for (let k = l0 - 1; k >= 0; k--) {
      if (!lines[k].trim()) continue;
      const lw = lineW(lines[k]);
      if (lw > w) continue;
      return lw === w && ITEM_RE.test(lines[k]) ? k : -1;
    }
    return -1;
  }
  function nextSibling(lines, e0, w) {
    for (let k = e0 + 1; k < lines.length; k++) {
      if (!lines[k].trim()) continue;
      const lw = lineW(lines[k]);
      if (lw > w) continue;
      return lw === w && ITEM_RE.test(lines[k]) ? k : -1;
    }
    return -1;
  }
  function swapRanges(lines, a0, a1, b0, b1) {
    const A = lines.slice(a0, a1 + 1), gap = lines.slice(a1 + 1, b0), B = lines.slice(b0, b1 + 1);
    return [...lines.slice(0, a0), ...B, ...gap, ...A, ...lines.slice(b1 + 1)];
  }
  function indentLines(lines, l0, dir) {
    const e0 = sumUnitEnd(lines, l0, "item", l0), w = lineW(lines[l0] || "");
    let to;
    if (dir > 0) {
      const k = prevSibling(lines, l0);
      if (k < 0) return "上面没有同一级的条目，不能再缩进";
      const m = lines[k].match(ITEM_RE);
      to = lineW(lines[k]) + m[2].length + m[3].length;
    } else {
      if (!w) return "已经是最外一级了";
      let k = l0 - 1;
      while (k >= 0 && !(lines[k].trim() && lineW(lines[k]) < w && ITEM_RE.test(lines[k]))) k--;
      to = k >= 0 ? lineW(lines[k]) : 0;
    }
    const d = to - w, out = lines.slice();
    for (let j = l0; j <= e0; j++) {
      if (!out[j].trim()) continue;
      if (d >= 0) out[j] = " ".repeat(d) + out[j];
      else {
        let cut = 0, rem = -d;
        while (cut < out[j].length && rem > 0 && (out[j][cut] === " " || out[j][cut] === "	")) {
          rem -= out[j][cut] === "	" ? 4 : 1;
          cut++;
        }
        out[j] = out[j].slice(cut);
      }
    }
    return out;
  }
  function sumMove(l0, l1, kind, dir) {
    const box = $("#summaryBox");
    const lines = (S.doc.summary || "").split("\n");
    const e0 = sumUnitEnd(lines, l0, kind, l1);
    let out = null;
    if (kind === "head") {
      const h = (lines[l0].match(HEAD_RE)?.[1] || "##").length;
      if (dir < 0) {
        let k = l0 - 1;
        while (k >= 0 && !(HEAD_RE.test(lines[k]) && lines[k].match(HEAD_RE)[1].length <= h)) k--;
        if (k >= 0 && lines[k].match(HEAD_RE)[1].length === h) out = swapRanges(lines, k, prevNonBlank(lines, l0 - 1), l0, e0);
      } else {
        const k = nextNonBlank(lines, e0 + 1);
        const m = k < lines.length ? lines[k].match(HEAD_RE) : null;
        if (m && m[1].length === h) out = swapRanges(lines, l0, e0, k, sumUnitEnd(lines, k, "head", k));
      }
      if (!out) {
        toast(dir < 0 ? "这一节已经是同一级里的第一节了" : "这一节已经是同一级里的最后一节了");
        return;
      }
    } else if (kind === "item") {
      const w = lineW(lines[l0] || "");
      if (dir < 0) {
        const k = prevSibling(lines, l0);
        if (k >= 0) out = swapRanges(lines, k, prevNonBlank(lines, l0 - 1), l0, e0);
        else if (w === 0) {
          const p = prevNonBlank(lines, l0 - 1);
          if (p >= 0) {
            const bk = sumBlocks(S.doc.summary || "").find((x) => x.a <= p && p <= x.b);
            const pa = bk ? bk.a : p;
            out = swapRanges(lines, pa, p, l0, e0);
          }
        }
      } else {
        const k = nextSibling(lines, e0, w);
        if (k >= 0) out = swapRanges(lines, l0, e0, k, sumUnitEnd(lines, k, "item", k));
        else if (w === 0) {
          const n = nextNonBlank(lines, e0 + 1);
          if (n < lines.length) {
            const bk = sumBlocks(S.doc.summary || "").find((x) => x.a <= n && n <= x.b);
            const nb = bk ? bk.b : n;
            out = swapRanges(lines, l0, e0, n, nb);
          }
        }
      }
      if (!out) {
        toast(dir < 0 ? "已经是第一条了" : "已经是最后一条了");
        return;
      }
    } else {
      const blocks = sumBlocks(S.doc.summary || "");
      const bi = blocks.findIndex((x) => x.a === l0 && x.b === l1);
      const bj = bi + dir;
      if (bi < 0 || bj < 0 || bj >= blocks.length) {
        toast(dir < 0 ? "已经在最前面了" : "已经在最后面了");
        return;
      }
      [blocks[bi], blocks[bj]] = [blocks[bj], blocks[bi]];
      out = joinBlocks(blocks).split("\n");
    }
    keepSumViewport(box, () => {
      pushSumUndo();
      S.doc.summary = sumTidy(out);
      markDirty();
      renderSummary(true);
    }, [l0, e0]);
  }
  function sumMerge(l0) {
    const box = $("#summaryBox");
    const lines = (S.doc.summary || "").split("\n");
    const k = prevSibling(lines, l0);
    if (k < 0) {
      toast("上面没有同一级的条目，不能合并");
      return;
    }
    const prev = lines[k].replace(/\s+$/, "");
    const cur = (lines[l0].match(ITEM_RE)?.[4] || "").trim();
    const join = /[。！？；…．.!?;：:）)】」』"”\]]$/.test(prev) ? "" : "；";
    keepSumViewport(box, () => {
      pushSumUndo();
      lines[k] = prev + join + cur;
      lines.splice(l0, 1);
      S.doc.summary = sumTidy(lines);
      markDirty();
      renderSummary(true);
      toast("已经并到上一条");
    }, [k, l0]);
  }
  function sumIndent(l0, dir) {
    const out = indentLines((S.doc.summary || "").split("\n"), l0, dir);
    if (typeof out === "string") {
      toast(out);
      return;
    }
    pushSumUndo();
    S.doc.summary = out.join("\n");
    markDirty();
    renderSummary(true);
  }
  function sumUndo() {
    if (!S.doc || !(S.sumUndo || []).length) return false;
    const prev = S.sumUndo.pop();
    S.sumRedo = S.sumRedo || [];
    S.sumRedo.push({ summary: S.doc.summary || "", sum_shots: (S.doc.sum_shots || []).slice() });
    if (S.sumRedo.length > 40) S.sumRedo.shift();
    const box = $("#summaryBox");
    const apply3 = () => {
      if (typeof prev === "string") {
        S.doc.summary = prev;
      } else if (prev) {
        S.doc.summary = prev.summary;
        if (Array.isArray(prev.sum_shots)) S.doc.sum_shots = prev.sum_shots;
      }
      if (summaryEditing) $("#summaryEdit").value = S.doc.summary;
      else renderSummary(true);
      markDirty();
    };
    if (summaryEditing) apply3();
    else keepSumViewport(box, apply3);
    S.undoTarget = "sum";
    toast("已撤销课程重点的修改");
    return true;
  }
  function sumRedo() {
    if (!S.doc || !(S.sumRedo || []).length) return false;
    const next = S.sumRedo.pop();
    S.sumUndo = S.sumUndo || [];
    S.sumUndo.push({ summary: S.doc.summary || "", sum_shots: (S.doc.sum_shots || []).slice() });
    if (S.sumUndo.length > 40) S.sumUndo.shift();
    const box = $("#summaryBox");
    const apply3 = () => {
      if (typeof next === "string") {
        S.doc.summary = next;
      } else if (next) {
        S.doc.summary = next.summary;
        if (Array.isArray(next.sum_shots)) S.doc.sum_shots = next.sum_shots;
      }
      if (summaryEditing) $("#summaryEdit").value = S.doc.summary;
      else renderSummary(true);
      markDirty();
    };
    if (summaryEditing) apply3();
    else keepSumViewport(box, apply3);
    S.undoTarget = "sum";
    toast("已重做课程重点的修改");
    return true;
  }
  function sumDelete(l0, l1, kind) {
    if (!S.doc) return;
    const box = $("#summaryBox");
    const lines = (S.doc.summary || "").split("\n");
    const k = kind || "other";
    const end = k === "item" ? sumUnitEnd(lines, l0, "item", l1) : k === "head" ? l0 : l1;
    keepSumViewport(box, () => {
      pushSumUndo();
      lines.splice(l0, end - l0 + 1);
      S.doc.summary = sumTidy(lines);
      markDirty();
      renderSummary(true);
    }, [l0, end]);
    toast(k === "head" ? "已删除这个小标题（下面的内容留着，并到上一节）" : "已删除");
  }
  function insertSumShot() {
    const v = $("#video");
    if (!S.doc || !(S.doc.summary || "").trim() || !v.getAttribute("src")) return;
    if (!S.info || !S.info.has_video) {
      toast("这是音频，没有画面可以截");
      return;
    }
    v.pause();
    const t = +v.currentTime.toFixed(2);
    const tag2 = `![[画面 ${fmt(t)}]]`;
    if (summaryEditing) {
      const ta = $("#summaryEdit");
      const pos = ta.selectionStart ?? ta.value.length;
      const nl = ta.value.indexOf("\n", pos);
      const at2 = nl < 0 ? ta.value.length : nl;
      const before = ta.value.slice(0, at2);
      const after = ta.value.slice(at2);
      ta.value = before + (before && !before.endsWith("\n\n") ? before.endsWith("\n") ? "\n" : "\n\n" : "") + tag2 + (after ? "\n\n" + after.replace(/^\n+/, "") : "");
      S.doc.summary = ta.value;
      S.doc.sum_shots = S.doc.sum_shots || [];
      if (!S.doc.sum_shots.some((x) => Math.abs(x - t) < 0.5)) S.doc.sum_shots.push(t);
      markDirty();
      toast("截图插进去了；点「完成编辑」就能看到");
      return;
    }
    const blocks = sumBlocks(S.doc.summary || "");
    const near = blocks.findIndex((b) => {
      const ft = figTime(b.lines[0]);
      return ft !== null && Math.abs(ft - t) < 0.5;
    });
    if (near >= 0) {
      toast("这个时间已经插过一张了");
      return;
    }
    const lines = (S.doc.summary || "").split("\n");
    const at = sumAnchor(S.doc.summary || "", t);
    pushSumUndo();
    const ins = (at > 0 && lines[at - 1].trim() ? [""] : []).concat([tag2], at < lines.length && lines[at].trim() ? [""] : []);
    lines.splice(at, 0, ...ins);
    S.doc.summary = lines.join("\n");
    S.doc.sum_shots = S.doc.sum_shots || [];
    if (!S.doc.sum_shots.some((x) => Math.abs(x - t) < 0.5)) S.doc.sum_shots.push(t);
    renderSummary();
    markDirty();
    const fig = $$("#summaryBox .shot-fig").find((f) => Math.abs(+(f.dataset.ft || 0) - t) < 0.1);
    if (fig) fig.scrollIntoView({ block: "nearest" });
    toast("截图插进课程重点了；位置不对可以拖动图下的「拖动」或点「上移 / 下移」", { ms: 5e3 });
  }
  async function moveSumShot(n, act) {
    if (!S.doc || !(S.doc.summary || "").trim()) return;
    const blocks = sumBlocks(S.doc.summary);
    const figs = blocks.map((b, i) => b.kind === "fig" ? i : -1).filter((i) => i >= 0);
    const bi = figs[n];
    if (bi == null) return;
    const t = figTime(blocks[bi].lines[0]);
    if (act === "copy" || act === "save") {
      const s = t != null ? figShot(t) : null;
      const e = t != null ? (S.doc.fig_edits || {})[String(t)] : null;
      await exportShot(act, s ? s.t : t, e);
      return;
    }
    if (act === "edit") {
      if (t == null) return;
      const s = figShot(t);
      const edit2 = (S.doc.fig_edits || {})[String(t)] || {};
      const r = await openShotEdit(s ? s.t : t, edit2);
      if (r) {
        setFigEdit(t, "crop", r.crop);
        setFigEdit(t, "marks", r.marks);
        renderSummary();
        markDirty();
      }
      return;
    }
    const box = $("#summaryBox");
    if (act === "del") {
      if (!await showConfirm("从课程重点里删掉这张图？", { okText: "删除", danger: true })) return;
      keepSumViewport(box, () => {
        pushSumUndo();
        blocks.splice(bi, 1);
        if (t != null && S.doc.sum_shots) S.doc.sum_shots = S.doc.sum_shots.filter((x) => Math.abs(x - t) >= 0.5);
        S.doc.summary = joinBlocks(blocks);
        renderSummary(true);
        markDirty();
      }, [blocks[bi].a, blocks[bi].b]);
      return;
    }
    const bj = act === "up" ? bi - 1 : bi + 1;
    if (bj < 0 || bj >= blocks.length) {
      toast(act === "up" ? "已经在最前面了" : "已经在最后面了");
      return;
    }
    keepSumViewport(box, () => {
      pushSumUndo();
      [blocks[bi], blocks[bj]] = [blocks[bj], blocks[bi]];
      S.doc.summary = joinBlocks(blocks);
      renderSummary(true);
      markDirty();
    }, [blocks[bi].a, blocks[bi].b]);
  }
  function toggleSummaryEdit(on) {
    summaryEditing = on ?? !summaryEditing;
    if (summaryEditing) bridge6?.ttsPauseSummaryEdit?.($("#summaryBox"));
    $("#summaryEdit").hidden = !summaryEditing;
    $("#summaryBox").hidden = summaryEditing;
    $("#summaryFormatBar").hidden = !summaryEditing;
    $("#btnEditSummary").textContent = summaryEditing ? "完成编辑" : "编辑";
    $("#btnEditSummary").classList.toggle("primary", summaryEditing);
    if (summaryEditing) {
      pushSumUndo();
      $("#summaryEdit").value = S.doc.summary || "";
      $("#summaryEdit").focus();
    } else {
      renderSummary(true);
      bridge6?.ttsResumeSummaryEdit?.();
    }
  }
  function applySummaryFormat(action, ta = $("#summaryEdit")) {
    const value = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    let next = value;
    let selStart = start;
    let selEnd = end;
    if (action === "bold" || action === "italic") {
      const mark = action === "bold" ? "**" : "*";
      if (start === end) {
        const sample = "文字";
        const wrap = mark + sample + mark;
        next = value.slice(0, start) + wrap + value.slice(end);
        selStart = start + mark.length;
        selEnd = selStart + sample.length;
      } else {
        const selected = value.slice(start, end);
        const inside = selected.startsWith(mark) && selected.endsWith(mark) && selected.length >= mark.length * 2;
        const outside = start >= mark.length && value.slice(start - mark.length, start) === mark && value.slice(end, end + mark.length) === mark && (mark !== "*" || value[start - 2] !== "*" && value[end + 1] !== "*");
        if (inside) {
          const rep = selected.slice(mark.length, -mark.length);
          next = value.slice(0, start) + rep + value.slice(end);
          selStart = start;
          selEnd = start + rep.length;
        } else if (outside) {
          next = value.slice(0, start - mark.length) + selected + value.slice(end + mark.length);
          selStart = start - mark.length;
          selEnd = end - mark.length;
        } else {
          next = value.slice(0, start) + mark + selected + mark + value.slice(end);
          selStart = start + mark.length;
          selEnd = end + mark.length;
        }
      }
    } else {
      const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const rawEnd = value.indexOf("\n", end);
      const lineEnd = rawEnd < 0 ? value.length : rawEnd;
      const lines = value.slice(lineStart, lineEnd).split("\n");
      const toggle = (re, add) => {
        const all = lines.every((l) => !l.trim() || re.test(l));
        return lines.map((l, i) => !l.trim() ? l : all ? l.replace(re, "") : add(l, i)).join("\n");
      };
      const stripHead = (l) => l.replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)/, "");
      let rep = lines.join("\n");
      if (action === "h2") rep = toggle(/^\s*##\s+/, (l) => "## " + stripHead(l));
      else if (action === "h3") rep = toggle(/^\s*###\s+/, (l) => "### " + stripHead(l));
      else if (action === "ul") rep = toggle(/^\s*[-*+]\s+/, (l) => "- " + stripHead(l));
      else if (action === "ol") rep = toggle(/^\s*\d+[.)]\s+/, (l, i) => `${i + 1}. ` + stripHead(l));
      else if (action === "quote") rep = toggle(/^\s*>\s?/, (l) => "> " + stripHead(l));
      next = value.slice(0, lineStart) + rep + value.slice(lineEnd);
      selStart = lineStart;
      selEnd = lineStart + rep.length;
    }
    ta.value = next;
    ta.focus();
    ta.setSelectionRange(selStart, selEnd);
    if (ta.id === "summaryEdit" && S.doc) {
      S.doc.summary = ta.value;
      markDirty();
    } else ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function openSumEditor(block2, isNew = false, split = false, init2, caret, hasNewUndo = false) {
    const box = $("#summaryBox");
    const boxTop = box.scrollTop;
    const spec = (block2.dataset.l || "").split("-").map(Number);
    if (spec.length < 2 || spec.some(isNaN)) return;
    const [a, b] = spec;
    const lines = (S.doc.summary || "").split("\n");
    const raw = lines.slice(a, b + 1).join("\n");
    const kind = sumKind(block2);
    const canSplit = kind === "item";
    S.sumEditing = true;
    bridge6?.ttsPauseSummaryEdit?.(box);
    hideSumTools();
    const ed = document.createElement("div");
    ed.className = "sum-edit";
    ed.innerHTML = `<div class="sum-format-bar" aria-label="格式工具">
      <button type="button" data-se="format-bold" title="加粗（Ctrl+B）"><b>B</b></button>
      <button type="button" data-se="format-italic" title="斜体（Ctrl+I）"><i>I</i></button>
      ${kind === "item" ? "" : '<button type="button" data-se="format-h2" title="大标题">大标题</button><button type="button" data-se="format-h3" title="小标题">小标题</button>'}
      <span class="grow"></span>
      <span class="muted small-text">${kind === "item" ? "Enter 保存并加一条 · Tab 缩进 · Shift+Tab 取消缩进 · Esc 取消" : "Enter 保存 · Esc 取消"}</span>
    </div>
    <textarea rows="1" spellcheck="false"></textarea>
    <div class="sum-edit-bar">
      <button type="button" class="btn primary small" data-se="save">保存</button>
      <button type="button" class="btn small" data-se="cancel">取消</button>
      ${canSplit ? '<button type="button" class="btn small" data-se="split">在光标处拆成两条</button>' : ""}
    </div>`;
    const im = kind === "item" && a === b ? raw.match(ITEM_RE) : null;
    const hm = kind === "head" && a === b ? raw.match(HEAD_RE) : null;
    const itemPre = im ? im[1] + im[2] + im[3] : "";
    const initVal = init2 !== void 0 ? init2 : isNew ? "" : im ? im[4] : hm ? hm[2] : raw;
    const ta = $("textarea", ed);
    ta.value = initVal;
    const fit = () => {
      ta.style.height = "auto";
      ta.style.height = Math.max(32, ta.scrollHeight + 2) + "px";
    };
    const editPath = S.path;
    const editDoc = S.doc;
    let blurTimer = null;
    let closed = false;
    const retab = (dir) => {
      if (S.path !== editPath || S.doc !== editDoc) {
        closed = true;
        S.sumEditing = false;
        return;
      }
      closed = true;
      S.sumEditing = false;
      clearTimeout(blurTimer);
      const cur = (S.doc.summary || "").split("\n");
      const m = (cur[a] || "").match(ITEM_RE);
      if (!m) return;
      const text2 = ta.value.replace(/\s*\n\s*/g, " ").trim();
      const pos2 = ta.selectionStart ?? text2.length;
      cur[a] = m[1] + m[2] + m[3] + (text2 || "…");
      if (!isNew) pushSumUndo();
      const out = indentLines(cur, a, dir);
      if (typeof out === "string") toast(out);
      S.doc.summary = (typeof out === "string" ? cur : out).join("\n");
      markDirty();
      const prevTop = box.scrollTop;
      renderSummary(true);
      box.scrollTop = prevTop;
      const again = $(`[data-l^="${a}-"]`, box);
      if (again) openSumEditor(again, isNew, false, text2, pos2, hasNewUndo);
    };
    const finish = (doSave, nextLine = false) => {
      if (closed) return;
      closed = true;
      S.sumEditing = false;
      clearTimeout(blurTimer);
      if (S.path !== editPath || S.doc !== editDoc) return;
      const cur = (S.doc.summary || "").split("\n");
      const txt = ta.value;
      if (!doSave || isNew && !txt.trim()) {
        if (isNew) {
          cur.splice(a, b - a + 1);
          S.doc.summary = sumTidy(cur);
          if (hasNewUndo && (S.sumUndo || []).length) S.sumUndo.pop();
          renderSummary(true);
        } else {
          keepSumViewport(box, () => renderSummary(true), [a, b]);
        }
        bridge6?.ttsResumeSummaryEdit?.();
        return;
      }
      let rep = [];
      if (kind === "item") {
        const heading2 = !split && txt.trim().match(/^(#{1,6})\s+([\s\S]+)$/);
        if (heading2) {
          rep = [heading2[1] + " " + heading2[2].trim()];
        } else {
          const m = (cur[a] || "").match(ITEM_RE);
          const indent = m ? m[1] : "";
          const marker = m ? m[2] : "-";
          const space = m ? m[3] : " ";
          const num = parseInt(marker, 10);
          const parts = txt.split("\n").map((t) => t.trim().replace(/^([-*+]|\d+[.)])\s+/, "")).filter(Boolean);
          rep = parts.map((t, k) => indent + (isNaN(num) ? marker : num + k + marker.slice(-1)) + space + t);
        }
      } else if (kind === "head") {
        const rawLine = txt.replace(/\s*\n\s*/g, " ").trim();
        const heading2 = rawLine.match(/^(#{1,6})\s+(.*)$/);
        const titleText = (heading2 ? heading2[2] : rawLine).trim();
        const prefix = heading2 ? heading2[1] : hm ? hm[1] : "##";
        rep = titleText ? [prefix + " " + titleText] : [];
      } else {
        rep = txt.trim() ? txt.replace(/\s+$/, "").split("\n") : [];
      }
      const outputKind = rep.length && HEAD_RE.test(rep[0]) ? "head" : kind;
      const changed = rep.join("\n") !== raw;
      if (isNew || changed) {
        if (!hasNewUndo) pushSumUndo();
        cur.splice(a, b - a + 1, ...rep);
      }
      if (nextLine && rep.length) {
        const cleanSummary = sumTidy(cur);
        S.doc.summary = cleanSummary;
        pushSumUndo();
        let at = a + rep.length;
        let ins;
        let nl;
        if (outputKind === "head") {
          at = a + 1;
          ins = ["", "- …", ""];
          nl = at + 1;
        } else if (kind === "item") {
          const lastSavedIdx = a + rep.length - 1;
          const unitEnd = sumUnitEnd(cur, lastSavedIdx, "item", lastSavedIdx);
          const m = (cur[lastSavedIdx] || "").match(ITEM_RE);
          const indent = m ? m[1] : "";
          const marker = m ? m[2] : "-";
          const space = m ? m[3] : " ";
          const num = parseInt(marker, 10);
          const nextMarker = isNaN(num) ? marker : num + 1 + marker.slice(-1);
          at = unitEnd + 1;
          ins = [indent + nextMarker + space + "…"];
          nl = at;
        } else {
          ins = ["", "…", ""];
          nl = at + 1;
        }
        cur.splice(at, 0, ...ins);
        S.doc.summary = cur.join("\n");
        markDirty();
        const prevTop = box.scrollTop;
        renderSummary(true);
        box.scrollTop = prevTop;
        const nextEl = $(`[data-l^="${nl}-"]`, box);
        if (nextEl) {
          openSumEditor(nextEl, true, false, void 0, void 0, true);
        } else {
          S.doc.summary = cleanSummary;
          if ((S.sumUndo || []).length) S.sumUndo.pop();
          if (isNew || changed) markDirty();
          keepSumViewport(box, () => renderSummary(true), [a, b]);
          bridge6?.ttsResumeSummaryEdit?.();
        }
        return;
      }
      if (isNew || changed) {
        S.doc.summary = sumTidy(cur);
        markDirty();
      }
      keepSumViewport(box, () => renderSummary(true), [a, b]);
      bridge6?.ttsResumeSummaryEdit?.();
    };
    if (kind === "item") {
      block2.textContent = "";
      block2.appendChild(ed);
    } else block2.replaceWith(ed);
    fit();
    box.scrollTop = boxTop;
    try {
      ta.focus({ preventScroll: true });
    } catch (_) {
      ta.focus();
    }
    box.scrollTop = boxTop;
    const pos = caret != null ? caret : split ? Math.floor(ta.value.length / 2) : ta.value.length;
    ta.setSelectionRange(pos, pos);
    ed.addEventListener("pointerdown", (e) => {
      if (e.target.closest("[data-se]")) {
        e.preventDefault();
        clearTimeout(blurTimer);
      }
    });
    ed.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-se]");
      if (!btn) return;
      const act = btn.dataset.se;
      if (act.startsWith("format-")) {
        applySummaryFormat(act.slice(7), ta);
        fit();
        return;
      }
      if (act === "cancel") {
        finish(false);
        return;
      }
      if (act === "save") {
        finish(true);
        return;
      }
      if (act === "split") {
        const p = ta.selectionStart ?? Math.round(ta.value.length / 2);
        const pre = itemPre || "- ";
        const left = ta.value.slice(0, p).trimEnd();
        const right = ta.value.slice(p).trimStart();
        closed = true;
        S.sumEditing = false;
        clearTimeout(blurTimer);
        pushSumUndo();
        const cur = (S.doc.summary || "").split("\n");
        cur.splice(a, b - a + 1, pre + left, pre + right);
        S.doc.summary = sumTidy(cur);
        markDirty();
        keepSumViewport(box, () => renderSummary(true), [a, b]);
        bridge6?.ttsResumeSummaryEdit?.();
      }
    });
    ta.addEventListener("input", () => {
      const prevTop = box.scrollTop;
      const prevScroll = ta.scrollTop;
      fit();
      box.scrollTop = prevTop;
      ta.scrollTop = prevScroll;
    });
    ta.addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key.toLowerCase() === "b" || e.key.toLowerCase() === "i")) {
        e.preventDefault();
        e.stopPropagation();
        applySummaryFormat(e.key.toLowerCase() === "b" ? "bold" : "italic", ta);
        fit();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        finish(true, !split);
      } else if (e.key === "Tab" && kind === "item") {
        e.preventDefault();
        e.stopPropagation();
        if (/^#{1,6}\s+/.test(ta.value.trimStart())) toast("标题不能缩进，按 Enter 保存标题");
        else retab(e.shiftKey ? -1 : 1);
      }
    });
    ta.addEventListener("blur", () => {
      clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (!ed.isConnected || S.path !== editPath || S.doc !== editDoc) return;
        if (document.activeElement && ed.contains(document.activeElement)) return;
        finish(true);
      }, 120);
    });
  }
  var SUM_ICONS = {
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 19V5m-6 6l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 5v14m-6-6l6 6 6-6"/></svg>',
    merge: '<svg viewBox="0 0 24 24"><path d="M5 4h14M12 20V9m-5 5l5-5 5 5"/></svg>',
    split: '<svg viewBox="0 0 24 24"><path d="M4 7h6v10H4zM14 7h6v10h-6zM12 4v16"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M6 7h12M9 7V4h6v3m-7 0v13h8V7"/></svg>'
  };
  function sumToolsHTML(kind) {
    const B = (a, title) => `<button data-st="${a}" title="${title}">${SUM_ICONS[a]}</button>`;
    return B("edit", "编辑这一条") + B("up", kind === "head" ? "整节上移" : "上移") + B("down", kind === "head" ? "整节下移" : "下移") + (kind === "item" ? B("merge", "并到上一条") + B("split", "在光标处拆成两条") : "") + B("del", kind === "head" ? "删除这个小标题（内容并到上一节）" : kind === "item" ? "删除这一条" : "删除这一段");
  }
  function showSumTools(el) {
    const box = $("#summaryBox");
    const pane = box.parentElement || box;
    if (!sumToolsEl) {
      sumToolsEl = document.createElement("div");
      sumToolsEl.id = "sumTools";
      sumToolsEl.className = "sum-tools tts-skip";
      sumToolsEl.hidden = true;
      pane.appendChild(sumToolsEl);
      sumToolsEl.addEventListener("click", (e) => {
        const b = e.target.closest("[data-st]");
        const block2 = sumToolsBlock;
        if (!b || !block2 || !block2.isConnected) return;
        e.stopPropagation();
        const act = b.dataset.st;
        const [l0, l1] = (block2.dataset.l || "").split("-").map(Number);
        const kind = sumKind(block2);
        hideSumTools();
        if (act === "edit") openSumEditor(block2, false, false);
        else if (act === "split") openSumEditor(block2, false, true);
        else if (act === "up" || act === "down") sumMove(l0, l1, kind, act === "up" ? -1 : 1);
        else if (act === "merge") sumMerge(l0);
        else if (act === "del") sumDelete(l0, l1, kind);
      });
    }
    if (!sumToolsEl.isConnected) pane.appendChild(sumToolsEl);
    sumToolsEl.innerHTML = sumToolsHTML(sumKind(el));
    sumToolsBlock = el;
    sumToolsEl.hidden = false;
    const pr = pane.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    sumToolsEl.style.top = Math.max(0, er.top - pr.top - 2) + "px";
    sumToolsEl.style.right = Math.max(4, pr.right - er.right) + "px";
  }
  async function askPdfPath(sub) {
    const name = `${(S.doc?.title || "猛人学习").replace(/[\\/:*?"<>|]/g, "_")}（${sub}）.pdf`;
    return (await api("save_dialog", { ext: "pdf", name })).path || null;
  }
  async function systemPrint() {
    await api("print_state", { on: true }).catch(() => {
    });
    await new Promise((resolve) => {
      window.addEventListener("afterprint", () => resolve(), { once: true });
      window.print();
    });
    api("print_state", { on: false }).catch(() => {
    });
  }
  async function printDoc(kind, bodyHtml, fillImages, pdf = false) {
    const askFn = window.askPdfPath || askPdfPath;
    const printFn = window.systemPrint || systemPrint;
    const destPath = pdf ? await askFn(kind) : null;
    if (pdf && !destPath) return;
    $$("#printArea").forEach((el) => el.remove());
    const area = document.createElement("div");
    area.id = "printArea";
    area.className = "md";
    const title = S.doc && S.doc.title || kind;
    safeSetHtml(area, `<h1>${esc(title)}</h1><div class="print-sub">${esc(kind)}</div>${bodyHtml}`);
    document.body.appendChild(area);
    if (fillImages) fillImages(area);
    const t0 = Date.now();
    while (Date.now() - t0 < 8e3 && $$("img", area).some((img) => !img.getAttribute("src") || !img.complete)) {
      await new Promise((r) => setTimeout(r, 100));
    }
    document.body.classList.add("printing");
    const pageTitle = title.length > 30 ? title.slice(0, 29) + "…" : title;
    const d = /* @__PURE__ */ new Date();
    const when = `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
    const cssStr = (t) => '"' + String(t).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ") + '"';
    const head = "font-size: 8pt; color: #555;";
    const st = document.createElement("style");
    st.id = "printPage";
    st.textContent = `@page { margin: 18mm 14mm 12mm;
    @top-left { content: ${cssStr(when)}; ${head} }
    @top-center { content: ${cssStr(pageTitle)}; ${head} }
    @top-right { content: "第 " counter(page) " / " counter(pages) " 页"; ${head} }
    @bottom-center { content: ""; } }`;
    document.head.appendChild(st);
    try {
      if (pdf) {
        toast("正在导出 PDF…", { ms: 2e3 });
        const r = await api("print_pdf", { path: destPath });
        toast(`已导出 PDF：${r.path}`, { ms: 8e3, action: { label: "打开 PDF", run: () => api("open_file", { path: r.path }) } });
      } else {
        await printFn();
      }
    } catch (e) {
      fail(e);
    } finally {
      document.body.classList.remove("printing");
      area.remove();
      st.remove();
    }
  }
  function printSummary(pdf = false) {
    if (!S.doc || !(S.doc.summary || "").trim()) return Promise.resolve();
    const withTs = !!S.settings.print_ts_summary;
    const src = withTs ? S.doc.summary : stripTs(S.doc.summary);
    const html3 = md(src, { figureTimes: withTs });
    return printDoc("课程重点", html3, (box) => hydrateFigures(box), pdf);
  }
  function printSubs(pdf = false) {
    if (!S.doc || !S.doc.segments.length) return Promise.resolve();
    const shots = {};
    (S.doc.sub_shots || []).forEach((x) => {
      const i = findIndex(x.at);
      (shots[i] = shots[i] || []).push(x);
    });
    const figs = (i) => (shots[i] || []).sort((a, b) => a.t - b.t).map((x) => `<figure class="shot-fig" data-pk="${S.doc.sub_shots.indexOf(x)}"${x.w ? ` style="max-width:${x.w}px"` : ""}><img alt=""></figure>`).join("");
    const html3 = figs(-1) + S.doc.segments.map((s, i) => {
      const d = doubtOf(s);
      return `<div class="print-cue">${S.settings.print_ts_subs !== false ? `<span class="print-t">[${fmt(s.start)}]</span> ` : ""}${esc(s.text)}${d ? ` <span class="print-doubt">〔存疑：${esc(d.reason || "")}〕</span>` : ""}${(s.tr || "").trim() ? `<div class="print-tr">${esc(s.tr)}</div>` : ""}</div>${figs(i)}`;
    }).join("");
    return printDoc("完整字幕", html3, (box) => $$("[data-pk]", box).forEach((f) => {
      const x = S.doc.sub_shots[+(f.dataset.pk || 0)];
      if (x) frameUrl(x.t, false, x.crop, x.marks).then((u) => {
        if (u) f.querySelector("img").src = u;
      }).catch(() => {
      });
    }), pdf);
  }
  async function saveClipRecord(path, _doc, clip) {
    if (S.doc && S.path && S.path.toLowerCase() === String(path || "").toLowerCase()) {
      S.doc.clip = clip;
      S.docStale = false;
      markDirty();
      await save();
      return true;
    }
    await api("clip_record", { path, clip });
    bridge6?.loadLibrary();
    return false;
  }
  async function doClip() {
    try {
      await flushSave();
      const path = S.path;
      const doc = S.doc;
      const title = doc.title || "";
      let r = await api("clip", { path, doc });
      if (r.conflict) {
        const name = r.path.split(/[\\/]/).pop();
        const ok = await showConfirm(
          `「${name}」上次剪藏后在 Obsidian 里改过（最后修改 ${r.modified}）。

继续剪藏会用软件里的内容更新「课程重点」和「完整字幕」：你在这两块里直接改的文字会没掉。你自己加的小节、标注（> [!…]）、属性和状态会保留。旧笔记会先备份到：
%APPDATA%\\猛人学习\\backups\\笔记

要继续剪藏吗？`,
          { title: "笔记在 Obsidian 里被修改过", okText: "继续剪藏" }
        );
        if (!ok) {
          toast("没有剪藏，Obsidian 里的笔记保持不变");
          return true;
        }
        r = await api("clip", { path, doc, force: true });
      }
      const here = await saveClipRecord(path, doc, { path: r.path, time: r.time, hash: r.hash, file_hash: r.file_hash, tags: r.tags, img_base: r.img_base });
      toast(
        (here ? "" : `《${title}》`) + (doc.reviewed ? "已剪藏到 Obsidian" : "已剪藏到 Obsidian（字幕还没标记为已校对）") + (r.backup ? "。覆盖前的旧笔记已备份" : ""),
        { action: { label: "在 Obsidian 中打开", run: () => api("reveal", { target: r.uri }) }, ms: 7e3 }
      );
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }
  var suppressFigClick = 0;
  function sumTidy(lines) {
    return lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
  }
  function dropSumShot(n, at) {
    if (!S.doc || summaryEditing || S.sumEditing || S.chatAbort) return;
    const lines = (S.doc.summary || "").split("\n");
    const images = sumBlocks(S.doc.summary || "").filter((bk) => FIG_LINE.test(lines[bk.a] || ""));
    const block2 = images[n];
    if (!block2) return;
    const from = block2.a;
    const tag2 = lines[from];
    lines.splice(from, 1);
    lines.splice(Math.max(0, Math.min(lines.length, at > from ? at - 1 : at)), 0, "", tag2, "");
    const summary = sumTidy(lines);
    if (summary === S.doc.summary) return;
    const box = $("#summaryBox");
    keepSumViewport(box, () => {
      pushSumUndo();
      S.doc.summary = summary;
      markDirty();
      renderSummary(true);
    }, [block2.a, block2.b]);
  }
  function bindSumShotDrag(box) {
    let drag = null;
    let frame = 0;
    const finish = (apply3 = false) => {
      const d = drag;
      if (!d) return;
      drag = null;
      cancelAnimationFrame(frame);
      d.fig.classList.remove("sum-drag-source");
      document.body.classList.remove("sum-dragging");
      if (d.line) d.line.remove();
      try {
        d.source.releasePointerCapture(d.id);
      } catch (_) {
      }
      if (!d.active) return;
      suppressFigClick = Date.now() + 250;
      const unchanged = S.doc === d.doc && S.path === d.path && S.doc.summary === d.summary;
      if (apply3 && unchanged && d.at != null) dropSumShot(d.n, d.at);
      bridge6?.ttsResumeSummaryEdit?.();
    };
    const locate = () => {
      if (!drag || !drag.active) return;
      const d = drag;
      const r = box.getBoundingClientRect();
      d.at = null;
      d.line.hidden = true;
      if (!d.fig.isConnected || S.doc !== d.doc || S.doc.summary !== d.summary) {
        finish();
        return;
      }
      if (d.x < r.left || d.x > r.right || d.y < r.top || d.y > r.bottom) return;
      const nodes = $$("[data-l]", box).filter((el) => el !== d.fig);
      const next = nodes.find((el) => {
        const b = el.getBoundingClientRect();
        return d.y < (b.top + b.bottom) / 2;
      });
      const last = nodes[nodes.length - 1];
      d.at = next ? +(next.dataset.l || "").split("-")[0] : (S.doc.summary || "").split("\n").length;
      const y = next ? next.getBoundingClientRect().top : last ? last.getBoundingClientRect().bottom : r.top + 14;
      d.line.style.cssText = `left:${r.left + 10}px;top:${Math.max(r.top + 2, Math.min(r.bottom - 3, y))}px;width:${r.width - 20}px`;
      d.line.hidden = false;
    };
    const tick = () => {
      if (!drag || !drag.active) return;
      const r = box.getBoundingClientRect();
      const y = drag.y;
      if (drag.x >= r.left && drag.x <= r.right && y >= r.top && y <= r.bottom) {
        const speed = y < r.top + 44 ? -Math.ceil((r.top + 44 - y) / 2) : y > r.bottom - 44 ? Math.ceil((y - r.bottom + 44) / 2) : 0;
        if (speed) box.scrollTop += speed;
      }
      locate();
      if (drag) frame = requestAnimationFrame(tick);
    };
    box.addEventListener("pointerdown", (e) => {
      const source = e.target.closest('.shot-fig img, .fig-tools [data-sf="drag"]');
      if (!source || e.button !== 0 || e.isPrimary === false || !S.doc || summaryEditing || S.sumEditing || S.chatAbort) return;
      finish();
      const fig = source.closest(".shot-fig");
      drag = {
        source,
        fig,
        id: e.pointerId,
        n: $$(".shot-fig", box).indexOf(fig),
        doc: S.doc,
        path: S.path,
        summary: S.doc.summary,
        x: e.clientX,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        active: false
      };
      e.preventDefault();
      try {
        source.setPointerCapture(e.pointerId);
      } catch (_) {
      }
    });
    document.addEventListener("pointermove", (e) => {
      const d = drag;
      if (!d || e.pointerId !== d.id) return;
      if (!(e.buttons & 1)) {
        finish();
        return;
      }
      d.x = e.clientX;
      d.y = e.clientY;
      if (!d.active && Math.hypot(d.x - d.x0, d.y - d.y0) >= 5) {
        d.active = true;
        hideSumTools();
        bridge6?.ttsPauseSummaryEdit?.(box);
        d.fig.classList.add("sum-drag-source");
        document.body.classList.add("sum-dragging");
        d.line = document.createElement("div");
        d.line.className = "sum-drop-line tts-skip";
        document.body.appendChild(d.line);
        frame = requestAnimationFrame(tick);
      }
      if (d.active) {
        e.preventDefault();
        locate();
      }
    });
    document.addEventListener("pointerup", (e) => {
      if (drag && e.pointerId === drag.id) {
        drag.x = e.clientX;
        drag.y = e.clientY;
        locate();
        finish(true);
      }
    });
    document.addEventListener("pointercancel", (e) => {
      if (drag && e.pointerId === drag.id) finish();
    });
    box.addEventListener("lostpointercapture", () => {
      if (drag && !drag.source.isConnected) finish();
    });
    box.addEventListener("scroll", locate, { passive: true });
    box.addEventListener("dragstart", (e) => {
      if (e.target.closest(".shot-fig")) e.preventDefault();
    });
  }
  function bindSummary(b) {
    bridge6 = b;
    const box = $("#summaryBox");
    if (!box) return;
    bindSumShotDrag(box);
    box.addEventListener("mouseover", (e) => {
      if (S.sumEditing) return;
      const t = e.target.closest("#summaryBox [data-l]");
      if (!t || t.classList.contains("shot-fig") || t.classList.contains("book-fig")) return;
      showSumTools(t);
    });
    (box.parentElement || box).addEventListener("mouseleave", () => {
      if (!S.sumEditing) hideSumTools();
    });
    box.addEventListener("scroll", () => {
      if (!S.sumEditing) hideSumTools();
    }, { passive: true });
    box.addEventListener("click", async (e) => {
      const target = e.target;
      const sf = target.closest(".fig-tools [data-sf]");
      if (sf) {
        e.stopPropagation();
        const act = sf.dataset.sf;
        if (act === "drag") return;
        const fig = sf.closest(".shot-fig");
        const n = +(sf.parentElement.dataset.n || 0);
        if (act === "size") {
          const t = +(fig?.dataset.ft || 0);
          const cur = ((S.doc.fig_edits || {})[String(t)] || {}).w || null;
          openSizeMenu(sf, {
            w: cur,
            cur: fig ? fig.getBoundingClientRect().width : 480,
            set: (w) => {
              setFigEdit(t, "w", w);
              if (fig) fig.style.maxWidth = w ? w + "px" : "";
            },
            all: sizeAllShots
          });
          return;
        }
        await moveSumShot(n, act);
        return;
      }
      const simg = target.closest(".shot-fig img, .book-fig img");
      if (simg?.src) {
        if (Date.now() < suppressFigClick) {
          e.stopPropagation();
          return;
        }
        showLightbox(simg.src);
        return;
      }
      const ts = target.closest(".tslink");
      if (ts && ts.dataset.t != null) {
        bridge6?.seek(+ts.dataset.t, true);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || !sumToolsEl || sumToolsEl.hidden || !sumToolsBlock || !sumToolsBlock.isConnected) return;
      if (sumKind(sumToolsBlock) !== "item" || e.target?.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      const l0 = +(sumToolsBlock.dataset.l || "").split("-")[0];
      hideSumTools();
      sumIndent(l0, e.shiftKey ? -1 : 1);
    });
    $("#btnSumShot").onclick = () => {
      if (!S.job) insertSumShot();
    };
    $("#btnPrint").onclick = () => printSummary(false);
    $("#btnPdf").onclick = () => printSummary(true);
    $("#btnSubPrint").onclick = () => printSubs(false);
    $("#btnSubPdf").onclick = () => printSubs(true);
    $("#btnEditSummary").onclick = () => toggleSummaryEdit();
    $("#btnCopySummary").onclick = () => {
      if (S.doc?.summary) navigator.clipboard.writeText(S.doc.summary).then(() => toast("已复制课程重点"));
    };
    const sumEditEl = $("#summaryEdit");
    sumEditEl.addEventListener("input", (e) => {
      if (S.doc) {
        S.doc.summary = e.target.value;
        markDirty();
      }
    });
    sumEditEl.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "b" || k === "i") {
          e.preventDefault();
          e.stopPropagation();
          applySummaryFormat(k === "b" ? "bold" : "italic", sumEditEl);
        }
      }
    });
    $("#summaryFormatBar").addEventListener("click", (e) => {
      const b2 = e.target.closest("[data-sum-format]");
      if (b2) applySummaryFormat(b2.dataset.sumFormat);
    });
    $("#btnSummaryStale").onclick = () => {
      window.doSummary?.();
    };
    $("#btnSummaryStaleDismiss").onclick = () => {
      if (!S.doc) return;
      S.doc.summary_stale_dismissed = true;
      delete S.doc.summary_stale_dismissed_src;
      S.summaryOutdated = false;
      renderSummaryStale();
      markDirty();
      window.save?.();
    };
  }

  // src/modules/chat.ts
  var bridge7 = null;
  function renderChat() {
    const box = $("#chatBox");
    if (!box) return;
    const msgs = S.doc && S.doc.chat || [];
    if (!msgs.length) {
      box.innerHTML = `<div class="ai-empty">AI 读过这节课的全部字幕和术语表，可以问它任何内容。<br>回答里的时间点可以点击跳转。</div>`;
      return;
    }
    safeSetHtml(
      box,
      msgs.map((m) => `<div class="msg ${m.role}"><div class="bubble ${m.role === "assistant" ? "md" : ""}">${m.role === "assistant" ? md(m.content) : esc(m.content)}</div></div>`).join("")
    );
    box.scrollTop = box.scrollHeight;
  }
  async function streamAI(body, onText) {
    const { job: id } = await api(body.api || "chat", body);
    let stopped = false;
    const abort = { isChat: true, abort() {
      stopped = true;
      api("cancel", { id }).catch(() => {
      });
    } };
    S.chatAbort = abort;
    let text2 = "";
    let since = 0;
    let wake = null;
    const offItems = onEvent("job.items", (d) => {
      if (d?.id === id && wake) {
        const w = wake;
        wake = null;
        w();
      }
    });
    const offStat = onEvent("job.status", (d) => {
      if (d?.id === id && wake) {
        const w = wake;
        wake = null;
        w();
      }
    });
    try {
      for (; ; ) {
        const { job } = await api("job", { id, since });
        since = job.total;
        if (job.items.length) {
          text2 += job.items.join("");
          onText(text2);
        }
        if (stopped) {
          const e = new Error("已停止");
          e.name = "AbortError";
          throw e;
        }
        if (job.status === "error") throw new Error(job.error);
        if (job.status !== "running") break;
        const waitMs = hasRecentPush(3e3) ? 1500 : 150;
        await new Promise((r) => {
          wake = r;
          setTimeout(() => {
            if (wake === r) {
              wake = null;
              r();
            }
          }, waitMs);
        });
      }
    } finally {
      offItems();
      offStat();
      if (S.chatAbort === abort) S.chatAbort = null;
    }
    return text2;
  }
  async function sendChat(q) {
    q = (q || "").trim();
    if (!q || !S.doc) return;
    if (S.chatAbort) return;
    const chatPath = S.path;
    const chatDoc = S.doc;
    chatDoc.chat = chatDoc.chat || [];
    chatDoc.chat.push({ role: "user", content: q });
    $("#chatInput").value = "";
    renderChat();
    const box = $("#chatBox");
    box.insertAdjacentHTML("beforeend", `<div class="msg assistant"><div class="bubble md typing"></div></div>`);
    const bubble = box.lastElementChild.firstElementChild;
    const renderer = new StreamMdRenderer(bubble, { scrollBox: box });
    $("#btnSend").textContent = "停止";
    const sameLesson = () => S.path === chatPath && S.doc === chatDoc;
    let lastText = "";
    try {
      const text2 = await streamAI({ mode: "chat", doc: chatDoc, messages: chatDoc.chat }, (t) => {
        lastText = t;
        if (!sameLesson()) return;
        bubble.classList.remove("typing");
        renderer.update(t);
      });
      renderer.flush();
      if (!sameLesson()) return;
      chatDoc.chat.push({ role: "assistant", content: text2.trim() });
    } catch (e) {
      if (!sameLesson()) return;
      if (e.name === "AbortError") {
        renderer.flush();
        const t = lastText.trim() || bubble.innerText.trim();
        if (t) chatDoc.chat.push({ role: "assistant", content: t + "（已停止）" });
      } else {
        fail(e);
        chatDoc.chat.pop();
        $("#chatInput").value = q;
      }
    } finally {
      renderer.destroy();
      if (!S.chatAbort) $("#btnSend").textContent = "发送";
    }
    if (sameLesson()) {
      renderChat();
      markDirty();
    }
  }
  function stepResult(res, name) {
    const st = stageOf(res.task, name);
    if (st.status === "failed" || res.task?.status === "failed") {
      const err = st.error || res.task?.error;
      if (err && typeof err === "object") {
        if (err.error_code === "busy") {
          toast((err.message || "这节课正在被另一个任务整理") + "，请等那边整理完再试", { error: true, ms: 7e3 });
          return null;
        }
        fail(new Error(err.message || res.task?.message || "出错了"));
        return null;
      }
      fail(new Error(err || res.task?.message || "出错了"));
      return null;
    }
    if (st.status === "skipped") return { skipped: st.reason || "已跳过" };
    if (st.status === "completed") return st.result || {};
    return null;
  }
  function reviewToast(out) {
    const n = out.added || 0;
    toast(n ? `查漏补缺：新添了 ${n} 条课程重点（已标上出处时间，可以直接修改）` : "查漏补缺：没有发现明显漏掉的要点");
  }
  function liveView() {
    const box = $("#summaryBox");
    let sumR = null;
    let sumText = "";
    return {
      onItems(items) {
        let cuesDirty = false;
        for (const x of items) {
          if (typeof x === "string") {
            if (!sumR && box) {
              sumR = new StreamMdRenderer(box, { scrollBox: box });
            }
            sumText += x;
            sumR?.update(sumText);
          } else if (x && x.kind === "reset") {
            S.doc.segments = [];
            cuesDirty = true;
          } else if (x && x.kind === "cue") {
            S.doc.segments.push({ start: x.start, end: x.end, text: x.text, tr: "" });
            cuesDirty = true;
          }
        }
        if (cuesDirty) renderCues();
      },
      finish() {
        sumR?.flush();
      },
      destroy() {
        sumR?.destroy();
        sumR = null;
      }
    };
  }
  async function startTranscribe(lang, provider, dbModel, dbAcct) {
    const had = S.doc.segments.length > 0;
    if (had) {
      S.doc.versions = S.doc.versions || [];
      S.doc.versions.unshift({ at: (/* @__PURE__ */ new Date()).toLocaleString("zh-CN", { hour12: false }), count: S.doc.segments.length, segments: S.doc.segments });
      S.doc.versions = S.doc.versions.slice(0, 5);
      S.doc.segments = [];
      S.doc.doubts = [];
      S.doc.reviewed = false;
      S.undo = [];
      S.redo = [];
      renderCues();
      await flushSave();
    }
    const live = liveView();
    let res;
    try {
      res = await runSteps(["transcribe"], "正在识别语音…", {
        redo: ["transcribe"],
        opts: { lang, provider, allow_no_teacher: true, doubao_model: dbModel || "", doubao_account: dbAcct || "" },
        onItems: live.onItems
      });
      live.finish();
    } catch (e) {
      fail(e);
      return false;
    } finally {
      live.destroy();
    }
    if (res.status === "detached") return false;
    bridge7?.renderDoc();
    const out = stepResult(res, "transcribe");
    if (!out) return false;
    toast(`生成了 ${S.doc.segments.length} 句字幕`);
    return true;
  }
  async function startCorrect(silent = false) {
    if (!S.doc.segments.length) return false;
    window.pushCueUndo?.();
    const before = S.doc.segments.map((s) => s.text);
    let res;
    try {
      res = await runSteps(["correct"], "AI 正在按术语表校对…", {
        redo: ["correct"],
        opts: { allow_no_teacher: true }
      });
    } catch (e) {
      fail(e);
      return false;
    }
    if (res.status === "detached") return false;
    bridge7?.renderDoc();
    const out = stepResult(res, "correct");
    if (!out) return false;
    if (out.skipped !== void 0) {
      if (!silent) toast(out.skipped);
      return true;
    }
    let n = 0;
    S.doc.segments.forEach((s, i) => {
      if (before[i] !== void 0 && s.text !== before[i]) {
        recordFix(S.doc, s, before[i], s.text, "ai");
        n++;
      }
    });
    const doubts = out.doubts || 0;
    if (!silent || doubts) {
      toast((n ? `AI 校对修改了 ${n} 句` : "AI 校对没有发现要改的") + (doubts ? `；标出 ${doubts} 句存疑，建议点字幕栏上方的「存疑」回听确认` : ""), { ms: doubts ? 8e3 : 4e3 });
    }
    return true;
  }
  async function startTranslate(mode = "missing") {
    if (!S.doc.segments.length) return false;
    const all = mode === "all" || mode === true;
    let res;
    try {
      res = await runSteps(["translate"], "正在翻译成中文…", {
        redo: all ? ["translate"] : void 0,
        opts: all ? { any_lang: true, translate_all: true } : { any_lang: true }
      });
    } catch (e) {
      fail(e);
      return false;
    }
    if (res.status === "detached") return false;
    bridge7?.renderDoc();
    const out = stepResult(res, "translate");
    if (!out) return false;
    toast(out.skipped !== void 0 ? out.skipped : "翻译完成");
    return true;
  }
  async function doSummary() {
    if (S.chatAbort) {
      S.chatAbort.abort();
      return false;
    }
    if (summaryEditing) toggleSummaryEdit(false);
    if (S.settings.ai_hidden) {
      S.settings.ai_hidden = false;
      applyLayout();
      savePrefs();
    }
    $$(".ai-tabs .tab")[0].click();
    $("#btnSummary").textContent = "停止";
    $("#summaryBox").innerHTML = '<div class="typing muted">AI 正在阅读字幕…</div>';
    const steps = S.settings.auto_review ? ["summary", "review"] : ["summary"];
    const live = liveView();
    let res;
    let abort = null;
    try {
      res = await runSteps(steps, "AI 正在整理课程重点…", {
        onItems: live.onItems,
        onStart: (id) => {
          abort = { abort() {
            api("cancel", { id }).catch(() => {
            });
          } };
          S.chatAbort = abort;
        }
      });
      live.finish();
    } catch (e) {
      fail(e);
      return false;
    } finally {
      live.destroy();
      if (abort && S.chatAbort === abort) S.chatAbort = null;
      const btnSum = $("#btnSummary");
      if (btnSum) btnSum.textContent = S.doc && (S.doc.summary || "").trim() ? "重新生成" : "生成课程重点";
    }
    if (res.status === "detached") return false;
    bridge7?.renderDoc();
    const out = stepResult(res, "summary");
    if (!out) return false;
    if (steps.includes("review")) {
      const rv = stageOf(res.task, "review");
      if (rv.status === "completed") reviewToast(rv.result || {});
      else if (rv.status === "failed") toast("查漏补缺没有完成：" + (rv.error || ""), { error: true, ms: 8e3 });
    }
    return true;
  }
  async function runReview() {
    if (!S.doc || !(S.doc.summary || "").trim()) return false;
    try {
      const res = await runSteps(["review"], "AI 正在对照字幕查漏…");
      if (res.status === "detached") return false;
      bridge7?.renderDoc();
      const out = stepResult(res, "review");
      if (!out) return false;
      if (out.skipped !== void 0) {
        toast(out.skipped);
        return true;
      }
      reviewToast(out);
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }
  async function findNewTerms(silent = false) {
    if (!S.doc || !S.doc.segments.length) return;
    const pend = S.doc.terms_pending;
    if (!silent && pend && (pend.terms.length || pend.errors.length)) {
      await openTerms();
      return;
    }
    let res;
    try {
      res = await runSteps(["terms"], "正在找新术语…", { redo: ["terms"] });
    } catch (e) {
      fail(e);
      return;
    }
    if (res.status === "detached") return;
    bridge7?.renderDoc();
    const out = stepResult(res, "terms");
    if (!out) return;
    const np = S.doc.terms_pending;
    if (!np || !np.terms.length && !np.errors.length) {
      if (!silent) toast("没有找到术语表以外的新术语");
      return;
    }
    await openTerms();
  }
  function termRow(kind, x, i) {
    if (kind === "term") {
      return `<div class="tm-row" data-kind="term" data-i="${i}"><input type="checkbox" checked>
      <input class="tm-val tm-in" data-f="term" value="${esc(x.term)}">
      <span class="tm-meta">${x.time ? `<span class="tslink">[${esc(x.time)}]</span> ` : ""}${esc(x.quote || x.note || "")}</span></div>`;
    }
    return `<div class="tm-row" data-kind="error" data-i="${i}"><input type="checkbox" checked>
    <input class="tm-val tm-in" data-f="wrong" value="${esc(x.wrong)}"><span class="muted">→</span>
    <input class="tm-val tm-in" data-f="right" value="${esc(x.right)}">
    <span class="tm-meta">${x.time ? `<span class="tslink">[${esc(x.time)}]</span> ` : ""}${esc(x.quote || "")}</span></div>`;
  }
  function providerHint(p) {
    if (p === "local") return "在这台电脑上识别，不联网、不花钱（第一次用会下载约 230 MB 的模型）。不认识专用术语，识别完建议让 AI 按术语表校对。";
    const s = (S.settings?.providers || {})[p] || {};
    const model = p === "doubao" ? (S.doubaoOrder || []).map((k) => S.doubaoModels?.[k]?.short || k).join(" → ") + "（自动，用完换下一个）" : s.asr_model;
    const terms = {
      doubao: "术语会作为热词传给豆包。",
      openai: "术语会作为提示词传给 Whisper。",
      siliconflow: "硅基流动读不了术语表，建议识别后用 AI 校对。"
    };
    return `模型：${model || ""}${s.has_key ? "" : "　⚠ 还没有填写 API Key"}　${terms[p] || ""}`;
  }
  function teacherHint(id) {
    const t = bridge7?.teacherById(id);
    if (!t) return "不用术语表。可以在「设置 → 老师与术语表」里添加。";
    const n = (t.terms || "").split(/[\r\n,，、;；]+/).filter((x) => x.trim()).length;
    return `${t.terms_file ? "关联了术语表文件（自动读最新内容）　" : ""}${n ? `手写术语约 ${n} 个词条` : ""}${t.about ? "　背景：" + t.about.slice(0, 40) : ""}`;
  }
  async function openTerms() {
    const pend = S.doc && S.doc.terms_pending;
    if (!pend || !pend.terms.length && !pend.errors.length) {
      toast("没有待确认的新术语");
      return;
    }
    const dlg = $("#dlgTerms");
    const t = bridge7?.teacherById(S.doc.teacher);
    if (t) {
      try {
        const f = await api("terms_pending_filter", { teacher: t.id, terms: pend.terms, errors: pend.errors });
        if (f.removed) {
          pend.terms = f.terms;
          pend.errors = f.errors;
          markDirty();
          save();
        }
        if (!pend.terms.length && !pend.errors.length) {
          S.doc.terms_pending = null;
          markDirty();
          save();
          bridge7?.updateButtons();
          toast(`这节课找到的 ${f.removed} 条都已经在术语表里了（前面的课已经加过），不用再勾选`, { ms: 6e3 });
          return;
        }
        if (f.removed) toast(`去掉了 ${f.removed} 条术语表里已经有的（前面的课已经加过）`, { ms: 6e3 });
      } catch (_) {
      }
    }
    $("#tmNew").hidden = !!t;
    if (t) {
      const file = t.terms_file ? t.terms_file.split(/[\\/]/).pop() : "";
      $("#tmTitle").textContent = "这节课的新术语";
      $("#tmAdd").textContent = "加入术语表";
      safeSetHtml(
        $("#tmInfo"),
        `加进 <b>${esc(t.name || "")}</b> 的术语表` + (file ? `：写在「${esc(file)}」末尾的「逐课补充（猛人学习）」一节，写之前自动备份。` : "（老师档案里的术语）。") + "只记录名称，不写定义。不对的去掉勾，写错的可以直接改；点时间可以回听。"
      );
    } else {
      let plan = { folder: "", teachers: [], binds: [] };
      try {
        plan = await api("glossary_plan", { path: S.path });
      } catch (_) {
        const dirs = [];
        const walk = (ns, dep) => {
          for (const n of ns || []) {
            if (n.type !== "folder") continue;
            if (window.insideDir?.(S.path, n.path)) dirs.push({ path: n.path, name: "　".repeat(dep) + n.name, top: dep === 0 });
            walk(n.children, dep + 1);
          }
        };
        walk(S.lib, 0);
        plan = { folder: "", teachers: S.teachers.map((x) => x.name), binds: dirs };
      }
      $("#tmTitle").textContent = "建立这位老师的术语表";
      $("#tmAdd").textContent = "建立术语表";
      safeSetHtml(
        $("#tmInfo"),
        "这节课还没有老师的术语表。勾选这节课的专用术语（不对的去掉勾，写错的直接改，点时间可以回听），填上老师名字：" + (plan.folder ? "软件会在 Obsidian「02、规则体系/02、课程专用规则」里建一份「老师名课程术语表」（结构和峰级那份一样），关联到这位老师；" : "还没有设置 Obsidian 库，术语先记在软件的老师档案里；") + "再把下面选的文件夹绑定这位老师。以后这个文件夹里的课，识别时把这些术语当热词、校对时参考，每节课整理完继续找新术语让你勾选。只记录名称，不写定义。"
      );
      $("#tmNames").innerHTML = (plan.teachers || []).map((n) => `<option value="${esc(n)}">`).join("");
      $("#tmName").value = "";
      $("#tmBind").innerHTML = (plan.binds || []).map((b) => `<option value="${esc(b.path)}" ${b.top ? "selected" : ""}>${esc(b.name)}${b.top ? "（加进媒体库的文件夹）" : ""}</option>`).join("") + '<option value="">不绑定（以后每节课自己在顶栏选老师）</option>';
    }
    const known = new Set(String(t?.terms || "").split(/[\n,，、;；]+/).map((x) => x.trim()).filter(Boolean));
    const termEntries = (pend.terms || []).map((x, i) => ({ x, i })).filter(({ x }) => !known.has(String(x.term || "").trim()));
    $("#tmList").innerHTML = (termEntries.length ? `<div class="tm-head">新术语（以后识别时当热词）</div>` + termEntries.map(({ x, i }) => termRow("term", x, i)).join("") : "") + (pend.errors.length ? `<div class="tm-head">识别错误（以后校对时参考）</div>` + pend.errors.map((x, i) => termRow("error", x, i)).join("") : "");
    $("#tmAdd").onclick = (e) => {
      if (!t && !$("#tmName").value.trim()) {
        e.preventDefault();
        toast("请填老师的名字", { error: true });
        $("#tmName").focus();
      }
    };
    dlg.returnValue = "";
    dlg.showModal();
    return new Promise((resolve) => {
      dlg.onclose = async () => {
        const v = dlg.returnValue;
        if (v === "add") await addTerms(t ? null : { name: $("#tmName").value.trim(), bind: $("#tmBind").value });
        else if (v === "drop") {
          S.doc.terms_pending = null;
          markDirty();
          save();
        }
        bridge7?.updateButtons();
        resolve();
      };
    });
  }
  async function addTerms(fresh) {
    const terms = [];
    const errors = [];
    $$("#tmList .tm-row").forEach((row) => {
      if (!$("input[type=checkbox]", row).checked) return;
      const pend = S.doc.terms_pending;
      const i = +(row.dataset.i || 0);
      const val = (f) => ($(`[data-f="${f}"]`, row)?.value || "").trim();
      if (row.dataset.kind === "term") {
        const x = pend.terms[i];
        if (val("term")) terms.push({ ...x, term: val("term") });
      } else {
        const x = pend.errors[i];
        if (val("wrong") && val("right")) errors.push({ ...x, wrong: val("wrong"), right: val("right") });
      }
    });
    if (!terms.length && !errors.length) {
      toast("一条都没勾，术语表没有改动");
      return;
    }
    if (fresh) {
      try {
        const r = await api("glossary_create", { name: fresh.name, bind: fresh.bind, terms, errors, title: S.doc.title });
        S.teachers = r.teachers;
        S.doc.teacher = r.teacher;
        S.doc.terms_pending = null;
        markDirty();
        await save();
        if (r.groups) {
          S.lib = r.groups;
          window.renderLibrary?.();
        } else {
          await window.loadLibrary?.();
        }
        bridge7?.renderTeacherSelect();
        toast(`${r.created ? "已建立" : "已加进"}「${r.name}」的术语表：新术语 ${r.terms} 条`, { ms: 8e3 });
      } catch (e) {
        fail(e);
      }
      return;
    }
    try {
      const r = await api("terms_add", { teacher: S.doc.teacher, terms, errors, title: S.doc.title });
      S.doc.terms_pending = null;
      markDirty();
      save();
      if (!r.file) await bridge7?.refreshSettingsOnly();
      toast(r.terms || r.errors ? `已加进术语表：新术语 ${r.terms} 条，识别错误 ${r.errors} 条` : "这些都已经在术语表里了", { ms: 7e3 });
    } catch (e) {
      fail(e);
    }
  }
  function openTranscribe() {
    if (!S.doc) return;
    const dlg = $("#dlgTranscribe");
    const tid = S.doc.teacher || "";
    const lang = S.doc.lang || bridge7?.teacherById(tid)?.lang || S.settings.last_lang || "zh";
    $$("input[name=lang]", dlg).forEach((r) => {
      r.checked = r.value === lang;
    });
    $("#trTeacher").innerHTML = bridge7?.teacherOptions(tid) || "";
    const trDbModel = $("#trDbModel");
    const trDbAcct = $("#trDbAcct");
    bridge7?.fillDbPickers(trDbModel, trDbAcct);
    const trProv = $("#trProvider");
    const syncDb = () => {
      const p = trProv.value;
      $("#trDbField").hidden = p !== "doubao";
      const hint = $("#trProviderHint");
      if (hint) hint.textContent = providerHint(p);
    };
    const syncProv = () => {
      const l = $("input[name=lang]:checked", dlg).value;
      trProv.value = asrDefault(l);
      syncDb();
    };
    const syncTeacher = () => {
      const tId = $("#trTeacher").value;
      const th = $("#trTeacherHint");
      if (th) th.textContent = teacherHint(tId);
      const ac = $("#trCorrect");
      if (ac) ac.checked = !!tId && !!S.settings.auto_correct;
    };
    syncProv();
    syncTeacher();
    const trWarn = $("#trWarn");
    if (trWarn) trWarn.hidden = !S.doc.segments.length;
    $$("input[name=lang]", dlg).forEach((r) => {
      r.onchange = syncProv;
    });
    trProv.onchange = syncDb;
    $("#trTeacher").onchange = () => {
      const t = bridge7?.teacherById($("#trTeacher").value);
      if (t && !S.doc.lang && t.lang) {
        $$("input[name=lang]", dlg).forEach((r) => {
          r.checked = r.value === t.lang;
        });
        syncProv();
      }
      syncTeacher();
    };
    dlg.returnValue = "";
    dlg.showModal();
    dlg.onclose = async () => {
      if (dlg.returnValue !== "ok") return;
      S.doc.teacher = $("#trTeacher").value;
      bridge7?.renderTeacherSelect();
      markDirty();
      const l = $("input[name=lang]:checked", dlg).value;
      const p = trProv.value;
      const ok = await startTranscribe(l, p, p === "doubao" ? trDbModel.value : "", p === "doubao" ? trDbAcct.value : "");
      if (ok && $("#trCorrect")?.checked && S.doc.teacher) await startCorrect(true);
    };
  }
  function openPipeline() {
    if (!S.doc) return;
    const dlg = $("#dlgPipeline");
    const has = S.doc.segments.length > 0;
    const lang = S.doc.lang || bridge7?.teacherById(S.doc.teacher)?.lang || S.settings.last_lang || "zh";
    $$("input[name=plLang]", dlg).forEach((r) => {
      r.checked = r.value === lang;
    });
    $("#plTeacher").innerHTML = bridge7?.teacherOptions(S.doc.teacher || "") || "";
    const plDbModel = $("#plDbModel");
    const plDbAcct = $("#plDbAcct");
    bridge7?.fillDbPickers(plDbModel, plDbAcct);
    const plProv = $("#plProvider");
    plProv.value = asrDefault(lang);
    const plAsrLabel = $("#plAsrLabel");
    if (plAsrLabel) plAsrLabel.textContent = has ? "重新生成字幕（会替换现有字幕）" : "生成字幕";
    const termsLabel = () => {
      const lb = $("#plTermsText");
      if (lb) {
        lb.textContent = $("#plTeacher").value ? "找出新术语，最后弹出来让你勾选，确认的加进术语表" : "找出这节课的专用术语，最后弹出来让你勾选、填老师名字，建立这位老师的术语表（以后的课接着积累）";
      }
    };
    const syncDb = () => {
      const asrOn = $("#plAsr").checked;
      const plProvField = $("#plProvField");
      if (plProvField) plProvField.hidden = !asrOn;
      const plHint = $("#plProviderHint");
      if (plHint) plHint.textContent = providerHint(plProv.value);
      const plDbField = $("#plDbField");
      if (plDbField) plDbField.hidden = !asrOn || plProv.value !== "doubao";
    };
    const sync = () => {
      const l = $("input[name=plLang]:checked", dlg).value;
      const tl = $("#plTranslate");
      tl.disabled = l !== "en";
      tl.checked = l === "en";
      $("#plCorrect").checked = !!$("#plTeacher").value && !S.doc.corrected;
      syncDb();
    };
    $("#plAsr").checked = !has;
    $("#plSummary").checked = !S.noSummary;
    const sumTextEl = $("#plSummaryText");
    if (sumTextEl) sumTextEl.textContent = S.noSummary ? "生成课程重点（这个文件夹设了不写，需要再勾）" : "生成课程重点";
    $("#plTerms").checked = true;
    $("#plClip").checked = !!(S.settings.obsidian && S.settings.obsidian.vault);
    sync();
    termsLabel();
    $$("input[name=plLang]", dlg).forEach((r) => {
      r.onchange = () => {
        plProv.value = asrDefault($("input[name=plLang]:checked", dlg).value);
        sync();
      };
    });
    $("#plAsr").onchange = syncDb;
    plProv.onchange = syncDb;
    $("#plTeacher").onchange = () => {
      const t = bridge7?.teacherById($("#plTeacher").value);
      if (t && !S.doc.lang && t.lang) {
        $$("input[name=plLang]", dlg).forEach((r) => {
          r.checked = r.value === t.lang;
        });
        plProv.value = asrDefault(t.lang);
      }
      termsLabel();
      sync();
    };
    dlg.returnValue = "";
    dlg.showModal();
    dlg.onclose = () => {
      if (dlg.returnValue === "ok") runPipeline();
    };
  }
  async function runPipeline() {
    S.cancelPipeline = false;
    S.doc.teacher = $("#plTeacher").value;
    bridge7?.renderTeacherSelect();
    markDirty();
    const lang = $("input[name=plLang]:checked").value;
    const steps = [];
    if ($("#plAsr").checked) steps.push("transcribe");
    if ($("#plCorrect").checked) steps.push("correct");
    if ($("#plTranslate").checked && !$("#plTranslate").disabled) steps.push("translate");
    if ($("#plSummary").checked) {
      steps.push("summary");
      if (S.settings.auto_review) steps.push("review");
    }
    if ($("#plTerms").checked) steps.push("terms");
    const clip = $("#plClip").checked;
    if (!steps.includes("transcribe") && !S.doc.segments.length) {
      toast("没有字幕，一键整理已停止", { error: true });
      return;
    }
    if (steps.length) {
      const provider = steps.includes("transcribe") ? $("#plProvider").value : "";
      try {
        await flushSave();
        await bgAdd({
          path: S.path,
          steps,
          lang,
          provider,
          allow_no_teacher: true,
          new_glossary: !S.doc.teacher,
          doubao_model: provider === "doubao" ? $("#plDbModel").value : "",
          doubao_account: provider === "doubao" ? $("#plDbAcct").value : ""
        }, { clip, terms: steps.includes("terms") });
      } catch (e) {
        fail(e);
        return;
      }
      toast(`《${S.doc.title}》交给后台整理了。可以打开别的课继续看、校对`, { ms: 8e3 });
      return;
    }
    if (clip && !await doClip()) {
      toast("「剪藏」没有完成", { error: true });
      return;
    }
    toast("一键整理完成");
  }
  function bindChatAndActions(b) {
    bridge7 = b;
    $$(".ai-tabs .tab").forEach((tab) => tab.onclick = () => {
      $$(".ai-tabs .tab").forEach((t) => t.classList.toggle("active", t === tab));
      $$(".ai-panel .ai-body").forEach((p) => p.hidden = p.dataset.pane !== tab.dataset.tab);
      applyLayout();
      bridge7?.updateButtons();
    });
    $("#btnTranscribe").onclick = () => {
      if (!S.job) openTranscribe();
    };
    $("#btnCorrect").onclick = () => {
      if (!S.job) startCorrect(false);
    };
    $("#btnTranslate").onclick = () => {
      if (S.job || !S.doc?.segments?.length) return;
      const segs = S.doc.segments;
      const miss = segs.filter((s) => String(s.text || "").trim() && !(s.tr || "").trim()).length;
      if (!miss) {
        showConfirm("所有字幕都已经有译文了，全部重新翻译？", { okText: "重新翻译" }).then((ok) => {
          if (ok) {
            snapshot();
            startTranslate("all");
          }
        });
        return;
      }
      const dlg = $("#dlgTranslate");
      const trAi = taskAi("translate");
      safeSetHtml(
        $("#tlInfo"),
        (S.doc.lang === "zh" ? "这是中文字幕，一般不需要翻译。<br>" : "") + `共 ${segs.length} 句，其中 ${miss} 句还没有译文。将使用 <b>${esc(S.providerNames[trAi.provider] || trAi.provider)} · ${esc(trAi.model || "")}</b> 翻译。`
      );
      const tlMissBtn = $("#tlMissing");
      tlMissBtn.textContent = miss ? `翻译缺少的 ${miss} 句` : "没有缺少的";
      tlMissBtn.disabled = !miss;
      $("#tlAll").hidden = miss === segs.length;
      dlg.returnValue = "";
      dlg.showModal();
      dlg.onclose = () => {
        if (dlg.returnValue === "missing" || dlg.returnValue === "all") {
          if (dlg.returnValue === "all") snapshot();
          startTranslate(dlg.returnValue);
        }
      };
    };
    $("#btnPipeline").onclick = () => {
      if (!S.job) openPipeline();
    };
    $("#btnSummary").onclick = () => {
      if (!S.job || S.chatAbort) doSummary();
    };
    $("#btnReview").onclick = () => {
      if (!S.job) runReview();
    };
    $("#btnTerms").onclick = () => {
      if (!S.job) findNewTerms();
    };
    $("#btnSend").onclick = () => {
      if (S.chatAbort) S.chatAbort.abort();
      else sendChat($("#chatInput").value);
    };
    $("#chatInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendChat(e.target.value);
      }
    });
    $("#btnClearChat").onclick = async () => {
      if (!S.doc || !S.doc.chat?.length) return;
      if (!await showConfirm("清空这段对话？", { okText: "清空", danger: true })) return;
      S.doc.chat = [];
      renderChat();
      markDirty();
    };
    $("#chips").addEventListener("click", (e) => {
      const q = e.target.closest("[data-q]")?.dataset.q;
      if (q) sendChat(q);
    });
  }

  // src/modules/book.ts
  var bridge8 = null;
  var BOOK_LAYOUT_KEY = "book-layout";
  var bookLayout = { src: 0, toc: 300, hide: {}, prev: null };
  try {
    Object.assign(bookLayout, JSON.parse(localStorage.getItem(BOOK_LAYOUT_KEY) || "{}"));
  } catch (_) {
  }
  var bookEditing = false;
  var bkChatMode = false;
  var bkChatScope = "chapter";
  var srcSeq = 0;
  var figWatch = null;
  function saveBookLayout() {
    try {
      localStorage.setItem(BOOK_LAYOUT_KEY, JSON.stringify(bookLayout));
    } catch (_) {
    }
  }
  function setMode(mode) {
    S.mode = mode;
    document.body.classList.toggle("mode-book", mode === "book");
    $("#bookMain").hidden = mode !== "book";
    if (mode === "book") {
      $("#stageMain").hidden = true;
      S.srcSeq = (S.srcSeq || 0) + 1;
      const v = $("#video");
      v.pause();
      v.removeAttribute("src");
      v.load();
    }
  }
  function bookShift() {
    const s = S.doc?.shift;
    return s === null || s === void 0 || s === "" ? null : +s;
  }
  function pageRef(n) {
    const s = bookShift();
    return s !== null && n - s >= 1 ? `P${n - s}` : `PDF 第 ${n} 页`;
  }
  function updateShiftHint() {
    const s = bookShift();
    const el = $("#bkShiftHint");
    if (el) el.textContent = s === null ? "不填就写成「PDF 第 X 页」" : `锚点：PDF 第 ${s + 1} 页 = P1`;
  }
  function bookJump(n) {
    if (!S.doc || S.mode !== "book") return;
    n = clamp(Math.round(n), 1, S.book && S.book.pages || 1);
    if (S.viewer) $("#bookPdf").src = S.viewer + "#page=" + n;
    else $("#bp-" + n)?.scrollIntoView({ block: "start" });
  }
  function chapterState(c) {
    return (c.md || "").trim() ? '<span class="ch-state ok">✓ 已整理</span>' : '<span class="ch-state">未整理</span>';
  }
  function applyBookLayout() {
    const h = bookLayout.hide || {};
    const main = $("#bookMain");
    for (const k of ["src", "toc", "note"]) $(`#bookMain [data-col="${k}"]`)?.classList.toggle("collapsed", !!h[k]);
    main.classList.toggle("note-hidden", !!h.note);
    main.classList.toggle("src-hidden", !!h.src);
    $("#bookLeft").style.width = bookLayout.src ? bookLayout.src + "px" : "";
    $("#bookToc").style.width = (bookLayout.toc || 300) + "px";
    $("#bookSplit").hidden = !!h.src || !!h.toc && !!h.note;
    $("#bookSplit2").hidden = !!h.toc || !!h.note;
    $("#bkZoom").textContent = h.src && h.toc && !h.note ? "还原" : "放大";
  }
  function setBookCol(k, hidden) {
    bookLayout.hide = { ...bookLayout.hide || {}, [k]: hidden };
    bookLayout.prev = null;
    applyBookLayout();
    saveBookLayout();
  }
  function bookZoom() {
    const h = bookLayout.hide || {};
    if (h.src && h.toc && !h.note) bookLayout.hide = bookLayout.prev || {};
    else {
      bookLayout.prev = { ...h };
      bookLayout.hide = { src: true, toc: true, note: false };
    }
    applyBookLayout();
    saveBookLayout();
  }
  function openBook(d) {
    S.path = d.path;
    S.doc = d.doc;
    S.info = { has_video: false, book: d.book };
    S.book = d.book;
    S.viewer = d.viewer;
    S.pending = d.pending || [];
    bridge8?.revealInLibrary(d.path);
    S.undo = [];
    S.redo = [];
    S.sumUndo = [];
    S.sumRedo = [];
    S.searchQuery = "";
    S.hits = [];
    S.hitPos = -1;
    const searchEl = $("#search");
    if (searchEl) searchEl.value = "";
    const searchCnt = $("#searchCount");
    if (searchCnt) searchCnt.textContent = "";
    syncUndoButtons();
    S.dirty = false;
    S.lastSaved = d.doc.updated || null;
    S.rev = d.doc.rev || 0;
    S.bookSel = S.bookSel && S.bookSel.path === d.path ? S.bookSel : { path: d.path, i: -1 };
    S.bookChecked = /* @__PURE__ */ new Set();
    setMode("book");
    $("#empty").hidden = true;
    $("#fileTitle").textContent = d.doc.title;
    $("#fileTitle").title = d.path;
    document.title = `${d.doc.title} - 猛人学习`;
    $("#bkTitle").value = d.doc.title || "";
    $("#bkAuthor").value = d.doc.author || "";
    const s = bookShift();
    $("#bkFirst").value = s === null ? "" : String(s + 1);
    $("#bkFirst").closest(".field").hidden = d.book.kind !== "pdf";
    $("#bkInfo").textContent = `${d.book.kind_name}，${d.book.pages} ${d.book.unit}，约 ${Math.round(d.book.chars / 1e3)} 千字，${d.book.figures} 页有图表` + (d.book.kind === "pdf" && d.book.detected_shift === null ? "。没认出书上的页码，请填上面的「书上第 1 页是 PDF 第几页」" : "") + (d.book.scan && d.book.chars < d.book.pages * 50 ? "。⚠ 这个 PDF 几乎没有文字，请先点下面的「识别文字（OCR）」" : "") + (d.book.companion ? `。同时参考同名 Word「${d.book.companion}」的正文` : "") + (!d.book.toc && (d.doc.chapters || []).every((c) => /^第 \d+–\d+ 页$|^全文$/.test(c.title)) ? "。⚠ 没认出章节，建议点「AI 读目录分章」" : "");
    updateShiftHint();
    if (d.viewer) {
      $("#bookPdf").hidden = false;
      $("#bookText").hidden = true;
      $("#bookPdf").src = d.viewer;
    } else {
      $("#bookPdf").hidden = true;
      $("#bookText").hidden = false;
      $("#bookText").innerHTML = '<div class="muted">正在读取…</div>';
      const bPath = d.path;
      api("book_pages", { path: bPath }).then((r) => {
        if (S.mode !== "book" || S.path !== bPath) return;
        safeSetHtml(
          $("#bookText"),
          r.pages.map((p) => `<div class="bpage" id="bp-${p.n}"><span class="bref">第 ${p.n} ${S.book.unit || "段"}</span>${esc(p.text)}${p.images.map((u) => `<img src="${esc(u)}" alt="">`).join("")}</div>`).join("")
        );
      }).catch((e) => {
        if (S.path === bPath) fail(e);
      });
    }
    $("#bkMetaBox").open = $("#bkInfo").textContent.includes("⚠") || !(d.doc.chapters || []).some((c) => (c.md || "").trim());
    $("#bkSrcMode [data-m=orig]").textContent = d.viewer ? "PDF" : "原样";
    const bkOcrBtn = $("#bkOcr");
    bkOcrBtn.hidden = !(d.book.kind === "pdf" && d.book.scan);
    bkOcrBtn.textContent = d.book.chars < d.book.pages * 50 ? "识别文字（OCR）" : "重新识别文字";
    bkOcrBtn.classList.toggle("primary", d.book.chars < d.book.pages * 50);
    $("#bkSrcText").innerHTML = "";
    delete $("#bkSrcText").dataset.key;
    applyBookLayout();
    setSrcMode(false);
    bridge8?.renderTeacherSelect();
    renderBook();
    bridge8?.updateButtons();
    bridge8?.updateSaveLabel();
    bridge8?.renderLibrary();
    bridge8?.busyNotice(d);
  }
  function renderBook() {
    const d = S.doc;
    const list2 = $("#bkChapters");
    const chs = d.chapters || [];
    list2.innerHTML = `<div class="ch-row overview ${S.bookSel.i === -2 ? "active" : ""}" data-ch="-2"><span>📘</span><span>00、全书总览</span>${(d.overview || "").trim() ? '<span class="ch-state ok">✓ 已生成</span>' : '<span class="ch-state">未生成</span>'}</div>` + chs.map((c, i) => (c.part && c.part !== (chs[i - 1] || {}).part ? `<div class="ch-part">${esc(c.part)}</div>` : "") + `<div class="ch-row ${S.bookSel.i === i ? "active" : ""} ${c.part ? "in-part" : ""}" data-ch="${i}">
      <input type="checkbox" data-chk ${S.bookChecked.has(i) ? "checked" : ""} title="勾选后点「整理选中的章节」">
      <input type="text" data-f="title" value="${esc(c.title)}" title="章名（可以直接改）">
      ${chapterState(c)}
      <span class="ch-pages">PDF 第<input type="number" data-f="start" value="${c.start}" min="1">–<input type="number" data-f="end" value="${c.end}" min="1">页
        <span class="grow"></span><button data-delch title="删除这一章（不影响原文）">✕ 删除</button></span></div>`).join("");
    renderTocCount();
    renderChapterView();
    bridge8?.updateButtons();
  }
  function renderTocCount() {
    const chs = S.doc && S.doc.chapters || [];
    $("#bkTocCount").textContent = chs.length ? `共 ${chs.length} 章 · 已整理 ${chs.filter((c) => (c.md || "").trim()).length}` : "";
    $("#bkMetaSum").textContent = S.doc ? ` · 《${S.doc.title || ""}》${bookShift() === null ? "" : ` · 书上第 1 页 = PDF 第 ${bookShift() + 1} 页`}` : "";
  }
  function hydrateBookFigs(root) {
    const path = S.path;
    $$(".book-fig", root).forEach((fig) => {
      api("book_fig", { path, n: +(fig.dataset.pn || 0), region: fig.dataset.reg || "" }).then((r) => {
        const img = fig.querySelector("img");
        if (img && S.path === path) img.src = r.src;
      }).catch(() => {
        fig.querySelector("figcaption")?.insertAdjacentText("beforeend", "（图裁不出来）");
      });
    });
  }
  function renderChapterView() {
    const d = S.doc;
    const i = S.bookSel.i;
    const c = i >= 0 ? (d.chapters || [])[i] : null;
    const text2 = i === -2 ? d.overview : c ? c.md : "";
    bridge8?.stopTts();
    $("#bkTts").disabled = !(text2 || "").trim();
    $("#bkViewTitle").textContent = i === -2 ? "00、全书总览" : c ? `${String(i + 1).padStart(2, "0")}、${c.title}（${pageRef(c.start)}–${pageRef(c.end)}）` : "";
    const view = $("#bkView");
    if ((text2 || "").trim()) {
      safeSetHtml(view, bookMd(text2));
    } else {
      view.innerHTML = `<div class="ai-empty">${i === -2 ? "章节整理好以后，点「全书总览」生成。" : c ? "这一章还没整理。点「整理选中的章节」开始。" : "先核对上面的书名、作者和页码，再看看章节分得对不对，然后整理。"}</div>`;
    }
    hydrateBookFigs(view);
    $("#bkEdit").disabled = !(i === -2 || c);
    $("#bkCopy").disabled = !(text2 || "").trim();
    $("#bkViewHint").textContent = c && c.note ? c.note : "";
    if (bookEditing) toggleBookEdit(false);
    if (S.srcRead) loadSrcText();
    if (bkChatMode) renderBookChat();
  }
  function setSrcMode(read, auto = false) {
    S.srcRead = read;
    S.srcAuto = read && !!auto;
    $$("#bkSrcMode button").forEach((b) => b.classList.toggle("on", b.dataset.m === "read" === read));
    $("#bkSrcText").hidden = !read;
    $(S.viewer ? "#bookPdf" : "#bookText").hidden = read;
    if (!read) return Promise.resolve(true);
    return loadSrcText();
  }
  async function loadSrcText() {
    const box = $("#bkSrcText");
    const i = S.bookSel.i;
    const c = i >= 0 ? (S.doc.chapters || [])[i] : null;
    const a = c ? c.start : 1;
    const b = c ? c.end : S.book && S.book.pages || 1;
    const path = S.path;
    const key = `${path}|${a}-${b}|${c ? c.title : ""}`;
    if (box.dataset.key === key) return true;
    const my = ++srcSeq;
    box.dataset.key = key;
    box.innerHTML = '<div class="muted">正在读取原文…</div>';
    try {
      const r = await api("book_read", { path, start: a, end: b, shift: bookShift() });
      if (my !== srcSeq || S.path !== path) return false;
      safeSetHtml(
        box,
        `<h3>${esc(c ? c.title : "全书")}<span class="muted small-text tts-skip">　原文 ${esc(pageRef(a))}–${esc(pageRef(b))}</span></h3>` + (r.pages.map((p) => `<div class="bpage"><a class="pglink bref" data-n="${p.n}" title="在 PDF 里看这一页">${esc(p.ref)}</a>` + p.paras.map((x) => `<p>${esc(x)}</p>`).join("") + p.images.map((u) => `<img class="bfig-img" src="${esc(u)}" alt="" title="点开放大">`).join("") + (r.pdf && p.figure ? `<div class="bfig tts-skip" data-n="${p.n}"><div class="muted small-text">这一页有图表（朗读时跳过，点图放大）</div></div>` : "") + "</div>").join("") || '<div class="muted">这几页没有文字</div>')
      );
      box.scrollTop = 0;
      watchFigs(box);
      return true;
    } catch (e) {
      if (my === srcSeq) {
        delete box.dataset.key;
        box.innerHTML = `<div class="muted">读不出原文：${esc(e.message)}</div>`;
      }
      return false;
    }
  }
  function watchFigs(box) {
    if (figWatch) figWatch.disconnect();
    figWatch = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      figWatch?.unobserve(el);
      api("book_page_img", { path: S.path, n: +(el.dataset.n || 0) }).then((r) => {
        if (el.isConnected) el.insertAdjacentHTML("beforeend", `<img class="bfig-img" src="${esc(r.src)}" alt="第 ${el.dataset.n} 页" title="点开放大">`);
      }).catch(() => {
      });
    }), { root: box, rootMargin: "800px 0px" });
    $$(".bfig", box).forEach((el) => figWatch.observe(el));
  }
  function toggleBookEdit(on) {
    bookEditing = on ?? !bookEditing;
    if (bookEditing) bridge8?.stopTts();
    $("#bkEditor").hidden = !bookEditing;
    $("#bkView").hidden = bookEditing || bkChatMode;
    $("#bkEdit").textContent = bookEditing ? "完成编辑" : "编辑";
    const i = S.bookSel.i;
    if (bookEditing) $("#bkEditor").value = i === -2 ? S.doc.overview || "" : (S.doc.chapters[i] || {}).md || "";
    else {
      const keep = bookEditing;
      bookEditing = false;
      renderChapterView();
      bookEditing = keep;
    }
  }
  function bookChatWhere() {
    const i = S.bookSel ? S.bookSel.i : -1;
    const c = i >= 0 ? (S.doc.chapters || [])[i] : null;
    return bkChatScope === "book" || !c ? { scope: "book", key: "book", i: -1, c: null } : { scope: "chapter", key: `ch:${c.start}-${c.end}`, i, c };
  }
  function setNoteMode(chat) {
    bkChatMode = !!chat;
    if (bkChatMode && bookEditing) toggleBookEdit(false);
    if (bkChatMode) bridge8?.stopTts();
    $$("#bkNoteMode button").forEach((b) => b.classList.toggle("on", b.dataset.m === "chat" === bkChatMode));
    $("#bookNote").classList.toggle("chat-mode", bkChatMode);
    $("#bkChat").hidden = !bkChatMode;
    $("#bkView").hidden = bkChatMode || bookEditing;
    if (bkChatMode) {
      renderBookChat();
      $("#bkChatInput").focus();
    }
  }
  function renderBookChat() {
    if (!bkChatMode || !S.doc) return;
    const w = bookChatWhere();
    $$("#bkChatScope button").forEach((b) => b.classList.toggle("on", b.dataset.s === w.scope));
    $("#bkChatHint").textContent = w.scope === "book" ? "AI 读全部章节的笔记，再从原文里挑出和问题相关的页" : `AI 读「${w.c.title}」的原文全文和笔记`;
    $("#bkChatInput").placeholder = (w.scope === "book" ? "问整本书…" : "问这一章…") + "（Enter 发送，Shift+Enter 换行）";
    const msgs = (S.doc.book_chat || {})[w.key] || [];
    const box = $("#bkChatBox");
    if (msgs.length) {
      safeSetHtml(box, msgs.map((m) => `<div class="msg ${m.role}"><div class="bubble ${m.role === "assistant" ? "md" : ""}">${m.role === "assistant" ? bookMd(m.content) : esc(m.content)}</div></div>`).join(""));
    } else {
      box.innerHTML = `<div class="ai-empty">${w.scope === "book" ? "AI 读过全部章节的提炼笔记，回答时再从原文里挑出和问题相关的页。" : `AI 读过「${esc(w.c.title)}」的原文全文和提炼笔记。`}<br>回答里的页码可以点，原书那一列会跳到那一页。</div>`;
    }
    box.scrollTop = box.scrollHeight;
  }
  async function sendBookChat(q) {
    q = (q || "").trim();
    if (!q || !S.doc || S.chatAbort) return;
    const w = bookChatWhere();
    const path = S.path;
    const doc = S.doc;
    doc.book_chat = doc.book_chat || {};
    const list2 = doc.book_chat[w.key] = doc.book_chat[w.key] || [];
    list2.push({ role: "user", content: q });
    $("#bkChatInput").value = "";
    renderBookChat();
    const box = $("#bkChatBox");
    box.insertAdjacentHTML("beforeend", '<div class="msg assistant"><div class="bubble md typing"></div></div>');
    const bubble = box.lastElementChild.firstElementChild;
    const renderer = new StreamMdRenderer(bubble, { renderFn: bookMd, scrollBox: box });
    $("#bkChatSend").textContent = "停止";
    const sameBook = () => S.path === path && S.doc === doc;
    let lastText = "";
    try {
      const text2 = await streamAI({ api: "book_chat", path, scope: w.scope, i: w.i, key: w.key, messages: list2 }, (t) => {
        lastText = t;
        if (sameBook() && bubble.isConnected) {
          bubble.classList.remove("typing");
          renderer.update(t);
        }
      });
      renderer.flush();
      if (!sameBook()) return;
      list2.push({ role: "assistant", content: text2.trim() });
    } catch (e) {
      if (!sameBook()) return;
      if (e.name === "AbortError") {
        renderer.flush();
        const t = lastText.trim() || bubble.innerText.trim();
        if (t) list2.push({ role: "assistant", content: t + "（已停止）" });
      } else {
        fail(e);
        list2.pop();
        $("#bkChatInput").value = q;
      }
    } finally {
      renderer.destroy();
      if (!S.chatAbort) $("#bkChatSend").textContent = "发送";
    }
    if (sameBook()) {
      renderBookChat();
      syncBookFromDisk();
    }
  }
  function bookSrcSource() {
    const i = S.bookSel ? S.bookSel.i : -1;
    return { root: $("#bkSrcText"), pane: "booksrc:" + i, name: "原文", anchor: $("#bookLeft .bk-col-head"), onClose: () => {
      if (S.srcAuto) setSrcMode(false);
    } };
  }
  function bookGo(n) {
    if ((bookLayout.hide || {}).src) setBookCol("src", false);
    if (S.srcRead) setSrcMode(false);
    bookJump(n);
  }
  async function syncBookFromDisk() {
    const idle = () => S.mode === "book" && S.doc && !S.job && !S.dirty && !bookEditing && !S.chatAbort && !$("#bkChapters")?.contains(document.activeElement);
    if (!idle()) return;
    const path = S.path;
    try {
      const r = await api("doc", { path });
      if (S.path !== path || !idle() || (r.doc.rev || 0) === S.rev) return;
      S.doc = r.doc;
      S.rev = r.doc.rev || 0;
      S.lastSaved = r.doc.updated || S.lastSaved;
      S.pending = r.pending || [];
      bridge8?.syncLibFromDoc();
      renderBook();
    } catch (_) {
    }
  }
  function keepNotes(old, chs) {
    let kept = 0;
    const chapters = chs.map((c) => {
      const o = old.find((x) => +x.start === +c.start && +x.end === +c.end && (x.md || "").trim());
      if (!o) return { ...c, md: "" };
      kept++;
      return { ...c, md: o.md, ...o.updated ? { updated: o.updated } : {}, ...o.note ? { note: o.note } : {} };
    });
    return { chapters, kept };
  }
  function bookLive(items) {
    for (const x of items) {
      const c = x.kind === "chapter" && S.doc && (S.doc.chapters || [])[x.i];
      if (!c || c.title !== x.title || +c.start !== +x.start || +c.end !== +x.end) continue;
      Object.assign(c, { md: x.md, updated: x.updated, note: x.note });
      const st = $(`#bkChapters .ch-row[data-ch="${x.i}"] .ch-state`);
      if (st) st.outerHTML = chapterState(c);
      renderTocCount();
      if (S.bookSel.i === x.i && !bookEditing) renderChapterView();
    }
  }
  async function bookOrganize(indexes) {
    if (!indexes.length) {
      toast("没有要整理的章节", { error: true });
      return false;
    }
    try {
      const res = await runSteps(["organize"], "正在整理…", { opts: { chapters: indexes }, onItems: bookLive });
      if (res.status === "detached") return false;
      const out = stepResult(res, "organize");
      if (out && out.chapters) S.bookSel.i = indexes[indexes.length - 1];
      bridge8?.renderDoc();
      if (!out) return false;
      if (out.skipped !== void 0) {
        toast(out.skipped);
        return true;
      }
      toast(`整理好了 ${out.chapters} 章${out.added ? `，查漏补了 ${out.added} 条` : ""}。核对后可以点「全书总览」和「剪藏」`, { ms: 8e3 });
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }
  async function bookOverview() {
    if (!(S.doc.chapters || []).some((c) => (c.md || "").trim())) {
      toast("还没有整理好的章节", { error: true });
      return;
    }
    try {
      const res = await runSteps(["overview"], "AI 正在写全书总览…", { opts: { allow_partial: true } });
      if (res.status === "detached") return;
      const out = stepResult(res, "overview");
      if (out && out.skipped === void 0) S.bookSel.i = -2;
      bridge8?.renderDoc();
      if (out) toast(out.skipped !== void 0 ? out.skipped : "全书总览写好了");
    } catch (e) {
      fail(e);
    }
  }
  async function bookOcr() {
    const ok = await showConfirm(
      "用 Windows 自带的文字识别，把这本扫描书的每一页认成文字（在这台电脑上识别，不联网、不花钱，300 页大约 2 分钟）。\n\n识别完会另外生成一份带文字层的 PDF，原来的文件不动；这本新文件会加进媒体库。继续吗？",
      { title: "扫描版 PDF 文字识别" }
    );
    if (!ok) return;
    try {
      const r = await api("book_ocr", { path: S.path });
      let out = null;
      await bridge8?.runJob(r.job, "正在识别文字…", { onDone: (job) => {
        out = job.result;
      } });
      if (out && out.path) {
        await api("library_add_files", { paths: [out.path] }).catch(() => {
        });
        await window.loadLibrary?.();
        toast(`识别好了（${out.pages} 页），已经打开可搜索的这一份`, { ms: 8e3 });
        await window.openPath?.(out.path);
      }
    } catch (e) {
      fail(e);
    }
  }
  async function bookAiToc() {
    if ((S.doc.chapters || []).some((c) => (c.md || "").trim())) {
      const ok = await showConfirm("重新分章：起止页没变的章保留已经整理的内容，其他的要重新整理。继续吗？", { title: "AI 读目录分章" });
      if (!ok) return;
    }
    try {
      const r = await api("book_chapters", { path: S.path, ai: true, shift: bookShift() });
      await bridge8?.runJob(r.job, "AI 正在读目录…", {
        onDone: (job) => {
          const chs = job.result.chapters || [];
          S.doc.chapters = chs;
          S.bookChecked.clear();
          S.bookSel.i = chs.length ? 0 : -1;
          renderBook();
          markDirty();
          toast(`分好了 ${chs.length} 章`);
        }
      });
    } catch (e) {
      fail(e);
    }
  }
  async function bookClip() {
    try {
      await flushSave();
      const path = S.path;
      const doc = S.doc;
      const title = doc.title || "";
      let r = await api("book_clip", { path, doc });
      if (r.conflict) {
        const ok = await showConfirm(
          `下面这些笔记上次剪藏后在 Obsidian 里改过：
${r.changed.join("\n")}

继续剪藏会用软件里的内容更新软件写的那些小节。改过的笔记会先备份到：
%APPDATA%\\猛人学习\\backups\\笔记

要继续剪藏吗？`,
          { title: "笔记在 Obsidian 里被修改过", okText: "继续剪藏" }
        );
        if (!ok) {
          toast("没有剪藏");
          return;
        }
        r = await api("book_clip", { path, doc, force: true });
      }
      const here = await saveClipRecord(path, doc, { path: r.folder, time: r.time, files: r.files });
      toast((here ? "" : `《${title}》`) + `已剪藏 ${r.count} 篇笔记到 Obsidian`, {
        action: { label: "打开文件夹", run: () => api("reveal", { target: r.folder }) },
        ms: 8e3
      });
    } catch (e) {
      fail(e);
    }
  }
  function bindBook(b) {
    bridge8 = b;
    setInterval(syncBookFromDisk, 2e4);
    $("#bkTitle").onchange = (e) => {
      if (S.doc) {
        S.doc.title = e.target.value.trim() || S.doc.title;
        $("#fileTitle").textContent = S.doc.title;
        renderTocCount();
        markDirty();
      }
    };
    $("#bkAuthor").onchange = (e) => {
      if (S.doc) {
        S.doc.author = e.target.value.trim();
        markDirty();
      }
    };
    $("#bkFirst").onchange = (e) => {
      if (!S.doc) return;
      const v = e.target.value.trim();
      S.doc.shift = v ? Math.max(0, (+v || 1) - 1) : null;
      updateShiftHint();
      renderTocCount();
      renderChapterView();
      markDirty();
    };
    $("#bkChapters").addEventListener("click", async (e) => {
      const target = e.target;
      const row = target.closest(".ch-row");
      if (!row) return;
      const i = +(row.dataset.ch || -1);
      if (target.matches("[data-chk]")) {
        if (target.checked) S.bookChecked.add(i);
        else S.bookChecked.delete(i);
        return;
      }
      if (target.matches("[data-delch]")) {
        const c = S.doc.chapters[i];
        if ((c.md || "").trim() && !await showConfirm(`删除「${c.title}」？已整理的内容也会删掉。`, { okText: "删除", danger: true })) return;
        S.doc.chapters.splice(i, 1);
        S.bookChecked.clear();
        if (S.bookSel.i >= S.doc.chapters.length) S.bookSel.i = S.doc.chapters.length - 1;
        renderBook();
        markDirty();
        return;
      }
      if (target.matches("input[data-f]")) return;
      S.bookSel = { path: S.path, i };
      $$("#bkChapters .ch-row").forEach((r) => r.classList.toggle("active", +(r.dataset.ch || -1) === i));
      renderChapterView();
      if (i >= 0 && S.doc.chapters[i]) bookJump(S.doc.chapters[i].start);
    });
    $("#bkChapters").addEventListener("change", (e) => {
      const target = e.target;
      if (!target.matches("input[data-f]")) return;
      const row = target.closest(".ch-row");
      const c = S.doc.chapters[+(row.dataset.ch || 0)];
      if (!c) return;
      if (target.dataset.f === "title") c.title = target.value.trim() || c.title;
      else {
        c[target.dataset.f] = clamp(+target.value || 1, 1, S.book.pages);
        if (c.end < c.start) c.end = c.start;
      }
      renderChapterView();
      markDirty();
    });
    $("#bkRun").onclick = () => {
      if (S.job) return;
      const idx = S.bookChecked.size ? [...S.bookChecked].sort((a, b2) => a - b2) : S.bookSel.i >= 0 ? [S.bookSel.i] : [];
      bookOrganize(idx);
    };
    $("#bkRunAll").onclick = () => {
      if (!S.job) bookOrganize(S.doc.chapters.map((c, i) => (c.md || "").trim() ? -1 : i).filter((i) => i >= 0));
    };
    $("#bkOverview").onclick = () => {
      if (!S.job) bookOverview();
    };
    $("#bkAiToc").onclick = () => {
      if (!S.job) bookAiToc();
    };
    $("#bkOcr").onclick = () => {
      if (!S.job) bookOcr();
    };
    $("#bkAddCh").onclick = () => {
      const last = S.doc.chapters[S.doc.chapters.length - 1];
      const start = last ? Math.min(last.end + 1, S.book.pages) : 1;
      S.doc.chapters.push({ title: "新的一章", start, end: S.book.pages, md: "" });
      S.bookSel.i = S.doc.chapters.length - 1;
      renderBook();
      markDirty();
    };
    $("#bkEdit").onclick = () => toggleBookEdit();
    $("#bkEditor").addEventListener("input", (e) => {
      const i = S.bookSel.i;
      const val = e.target.value;
      if (i === -2) S.doc.overview = val;
      else if (S.doc.chapters[i]) S.doc.chapters[i].md = val;
      markDirty();
    });
    $("#bkCopy").onclick = () => {
      const i = S.bookSel.i;
      navigator.clipboard.writeText(i === -2 ? S.doc.overview : S.doc.chapters[i].md).then(() => toast("已复制"));
    };
    $("#bkView").addEventListener("click", (e) => {
      const target = e.target;
      const fimg = target.closest(".book-fig img");
      if (fimg?.src) {
        showLightbox(fimg.src);
        return;
      }
      const a = target.closest(".pglink");
      if (!a) return;
      if (a.dataset.n) bookJump(+a.dataset.n);
      else {
        const s = bookShift();
        bookJump(+(a.dataset.p || 0) + (s === null ? 0 : s));
      }
    });
    $("#bookMain").addEventListener("click", (e) => {
      const target = e.target;
      const hide = target.closest("[data-hide]");
      const show = target.closest("[data-show]");
      if (hide) setBookCol(hide.dataset.hide, true);
      else if (show) setBookCol(show.dataset.show, false);
    });
    $("#bkZoom").onclick = bookZoom;
    $("#bkNoteMode").addEventListener("click", (e) => {
      const b2 = e.target.closest("[data-m]");
      if (b2 && S.doc) setNoteMode(b2.dataset.m === "chat");
    });
    $("#bkChatScope").addEventListener("click", (e) => {
      const b2 = e.target.closest("[data-s]");
      if (!b2 || S.chatAbort) return;
      if (b2.dataset.s === "chapter" && !(S.bookSel.i >= 0)) {
        toast("先在目录里点一章");
        return;
      }
      bkChatScope = b2.dataset.s;
      renderBookChat();
    });
    $("#bkChatSend").onclick = () => {
      if (S.chatAbort) S.chatAbort.abort();
      else sendBookChat($("#bkChatInput").value);
    };
    $("#bkChatInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendBookChat(e.target.value);
      }
    });
    $("#bkChips").addEventListener("click", (e) => {
      const b2 = e.target.closest("[data-q]");
      if (b2) sendBookChat(b2.dataset.q);
    });
    $("#bkChatClear").onclick = async () => {
      const w = bookChatWhere();
      if (S.chatAbort || !((S.doc.book_chat || {})[w.key] || []).length) return;
      if (!await showConfirm(w.scope === "book" ? "清空整本书的 AI 对话记录？" : `清空「${w.c.title}」的 AI 对话记录？`, { okText: "清空", danger: true })) return;
      try {
        await api("book_chat_clear", { path: S.path, key: w.key });
        delete S.doc.book_chat[w.key];
        renderBookChat();
        syncBookFromDisk();
      } catch (e) {
        fail(e);
      }
    };
    $("#bkChatBox").addEventListener("click", (e) => {
      const a = e.target.closest(".pglink");
      if (!a) return;
      if (a.dataset.n) bookGo(+a.dataset.n);
      else {
        const s = bookShift();
        bookGo(+(a.dataset.p || 0) + (s === null ? 0 : s));
      }
    });
    $("#bkSrcMode").addEventListener("click", (e) => {
      const b2 = e.target.closest("[data-m]");
      if (b2 && S.doc) setSrcMode(b2.dataset.m === "read");
    });
    $("#bkSrcTts").onclick = () => {
      if (S.doc) {
        setSrcMode(true, true).then((ok) => {
          if (ok) window.TTS?.button(bookSrcSource());
        });
      }
    };
    $("#bkSrcText").addEventListener("click", (e) => {
      const target = e.target;
      const img = target.closest(".bfig-img");
      if (img) {
        showLightbox(img.src);
        return;
      }
      const a = target.closest(".pglink");
      if (a) {
        setSrcMode(false);
        bookJump(+(a.dataset.n || 1));
      }
    });
    const bindBookSplit = (sel, fn) => {
      const bar = $(sel);
      if (!bar) return;
      let drag = false;
      bar.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        drag = true;
        bar.classList.add("dragging");
        document.body.classList.add("dragging-col");
        bar.setPointerCapture(e.pointerId);
      });
      bar.addEventListener("pointermove", (e) => {
        if (drag) fn(e);
      });
      const end = () => {
        if (!drag) return;
        drag = false;
        bar.classList.remove("dragging");
        document.body.classList.remove("dragging-col");
        saveBookLayout();
      };
      bar.addEventListener("pointerup", end);
      bar.addEventListener("pointercancel", end);
    };
    const W = () => $("#bookMain").getBoundingClientRect().width;
    bindBookSplit("#bookSplit", (ev) => {
      if ((bookLayout.hide || {}).note) {
        bookLayout.toc = Math.round(clamp($("#bookToc").getBoundingClientRect().right - ev.clientX, 210, 700));
      } else {
        const left = $("#bookLeft").getBoundingClientRect().left;
        bookLayout.src = Math.round(clamp(ev.clientX - left, 240, W() - 380 - ((bookLayout.hide || {}).toc ? 34 : $("#bookToc").getBoundingClientRect().width)));
      }
      applyBookLayout();
    });
    bindBookSplit("#bookSplit2", (ev) => {
      bookLayout.toc = Math.round(clamp(ev.clientX - $("#bookToc").getBoundingClientRect().left, 210, Math.max(210, W() - 340 - ((bookLayout.hide || {}).src ? 34 : $("#bookLeft").getBoundingClientRect().width))));
      applyBookLayout();
    });
  }

  // src/modules/mentor.ts
  var M = {
    list: [],
    cur: null,
    chat: null,
    job: null,
    searchHits: null,
    quotes: {},
    seq: 0,
    distill: {},
    polling: false,
    ov: {}
  };
  var bridge9 = null;
  var roundOn = () => !!bridge9?.roundOn();
  function switchView(v) {
    if (S.view === v) return;
    const was = S.view;
    S.view = v;
    bridge9?.closeMenus();
    applyAreaText();
    $$("#libTabs .lib-tab").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
    $$(".course-only").forEach((el) => {
      el.hidden = v === "mentor";
    });
    $$(".mentor-only").forEach((el) => {
      el.hidden = v !== "mentor";
    });
    if (v !== "mentor") {
      $("#libSearch").placeholder = v === "book" ? "筛选书名" : "筛选文件名";
      bridge9?.renderLibrary();
    }
    if (was !== "mentor" && v !== "mentor") return;
    bridge9?.stopTts();
    const mentor = v === "mentor";
    $("#mentorMain").hidden = !mentor;
    if (mentor) {
      $("#empty").hidden = true;
      $("#stageMain").hidden = true;
      $("#bookMain").hidden = true;
      const vid = $("#video");
      if (vid && !vid.paused) vid.pause();
      loadMentors();
    } else {
      const has = !!S.doc;
      $("#empty").hidden = has;
      $("#stageMain").hidden = !has || S.mode === "book";
      $("#bookMain").hidden = !has || S.mode !== "book";
    }
  }
  async function loadMentors() {
    try {
      M.list = (await api("mentor_list")).mentors;
    } catch (e) {
      fail(e);
      M.list = [];
    }
    if (M.cur && !M.list.some((m) => m.id === M.cur.mentor.id)) {
      M.cur = null;
      M.chat = null;
    }
    for (const m of M.list) {
      if (m.distilled && !m.distill_done && !M.distill[m.id]) {
        try {
          const st = await api("distill_status", { id: m.id });
          if (st.running) M.distill[m.id] = { job: st.running, progress: 0, message: "正在蒸馏…" };
        } catch (_) {
        }
      }
    }
    if (Object.keys(M.distill).length) pollDistill();
    if (bridge9?.loadRounds) await bridge9.loadRounds();
    renderMentorList();
    if (roundOn()) {
      bridge9?.renderRoundHead();
      bridge9?.renderRoundMsgs();
    } else if (!M.cur && M.list.length) {
      await openMentor(M.list[0].id, (M.list[0].chats[0] || {}).id);
    } else {
      renderMentorHead();
      renderMentorMsgs();
    }
  }
  function distillTag(m) {
    const d = M.distill[m.id];
    if (d) return `蒸馏中 ${Math.round((d.progress || 0) * 100)}%`;
    if (m.distilled && !m.distill_done) return "还没蒸馏完";
    return "";
  }
  function renderMentorList() {
    const box = $("#mentorList");
    const q = $("#mentorSearch").value.trim();
    const extra = bridge9?.roundListHTML(q) || "";
    if (!M.list.length) {
      box.innerHTML = '<div class="mt-empty">还没有老师。<br>点上方的人像加号按钮：从媒体库的课蒸馏一位新老师，或导入 Obsidian 里已经蒸馏好的老师文件夹。</div>' + extra;
      return;
    }
    box.innerHTML = '<div class="mt-section-label">老师</div>' + M.list.map((m) => {
      const chats = M.searchHits && M.searchHits[m.id] || m.chats || [];
      const miss = (m.sources || []).filter((s) => !s.found).length;
      return `<div class="mt-teacher" data-mid="${m.id}"><span>${esc(m.name)}</span><span class="grow"></span><span class="mt-tag">${distillTag(m)}</span><span class="muted">${(m.sources || []).length ? `${m.sources.length} 节课` : ""}${miss ? `，${miss} 节找不到视频` : ""}</span></div>` + chats.map((c) => `<div class="mt-chat ${!roundOn() && M.chat && M.chat.id === c.id ? "active" : ""}" data-mid="${m.id}" data-cid="${c.id}">${esc(c.title)}<small>${esc((c.updated || "").slice(5, 10))}</small></div>`).join("") + (q && !chats.length ? '<div class="mt-empty">没有找到</div>' : "");
    }).join("") + extra;
  }
  async function openMentor(mid, cid) {
    const my = ++M.seq;
    try {
      const cur = !M.cur || M.cur.mentor.id !== mid ? await api("mentor_open", { id: mid }) : M.cur;
      if (cur.mentor.distilled && cur !== M.cur) cur.distill = await api("distill_status", { id: mid });
      const chat = cid ? (await api("mentor_chat", { id: mid, cid })).chat : null;
      if (my !== M.seq) return;
      if (cur !== M.cur) {
        M.cur = cur;
        M.quotes = {};
      }
      M.ov[mid] = cur;
      M.chat = chat;
      if (bridge9) window.R && (window.R.mode = null);
    } catch (e) {
      if (my === M.seq) fail(e);
    }
    if (my !== M.seq) return;
    renderMentorHead();
    renderMentorMsgs();
    renderMentorList();
  }
  function renderMentorHead() {
    $$(".teacher-tools").forEach((el) => {
      el.hidden = roundOn();
    });
    $("#mentorSend").textContent = (roundOn() ? window.R?.job : M.job) ? "停止" : "发送";
    if (roundOn()) {
      bridge9?.renderRoundHead();
      return;
    }
    $("#roundTools").hidden = true;
    $("#topicTools").hidden = true;
    const name = M.cur ? M.cur.mentor.name : "老师工作台";
    $("#mentorName").textContent = name;
    $("#mentorChatTitle").textContent = M.cur ? M.chat ? M.chat.title : "新对话" : "";
    $("#mentorModel").textContent = $("#aiModel")?.textContent || "";
    const ready = !!M.cur && !!M.cur.files.atoms && !!M.cur.files.persona;
    const inp = $("#mentorInput");
    inp.placeholder = !M.cur ? "先在左边加一位老师" : ready ? `向${name}提问…（Enter 发送，Shift+Enter 换行）` : `${name}还没蒸馏完，蒸馏好以后就能对话`;
    inp.disabled = !ready;
    $("#mentorSend").disabled = !ready;
    $("#mentorNew").disabled = !ready;
    $("#mentorFav").disabled = !ready;
    $("#mentorSaveAll").disabled = !M.chat || !M.chat.messages.some((x) => x.role === "assistant" && !x.saved);
    renderDistillBar();
  }
  async function refreshMentorList() {
    try {
      M.list = (await api("mentor_list")).mentors;
    } catch (_) {
    }
    renderMentorList();
  }
  function citeHTML(inner, ctx = {}) {
    let mid = ctx.mid || M.cur && M.cur.mentor.id;
    return inner.split(/[、,，;；]\s*/).map((part) => {
      let p = part.trim();
      let who = "";
      const nm = p.match(/^([^\sS][^\s]{0,19})\s+(S\d{2,3}.*)$/);
      if (nm && ctx.names) {
        who = nm[1];
        p = nm[2];
        mid = ctx.names[who] || "";
      }
      const ov = M.ov[mid];
      let m;
      let sid = "";
      let t = null;
      let ok = false;
      let aid = "";
      if (m = p.match(/^(S\d{2,3})\s+(\d{1,2}:\d{2}(?::\d{2})?)/)) {
        sid = m[1];
        t = parseTs(m[2]);
        ok = !!ov && ov.mentor.sources.some((s) => s.sid === sid);
      } else if (m = p.match(/^(S\d{2,3}-[A-Za-z0-9]+)/)) {
        aid = m[1];
        sid = aid.split("-")[0];
        const a = ov && ov.atoms[aid];
        ok = !!a;
        t = a ? a.t : null;
      } else {
        return esc((who ? who + " " : "") + p);
      }
      const label = (who ? who + " " : "") + p;
      return `<a class="cite${ok ? "" : " bad"}" data-mid="${esc(mid || "")}" data-sid="${sid}" data-t="${t == null ? "" : t}" data-aid="${aid}"${ok ? "" : ' title="观点库和课程里找不到这个出处，可能是 AI 编的"'}>${esc(label)}</a>`;
    }).join(" ");
  }
  function answerHTML(text2, ctx = {}) {
    const marks = [];
    const pre = String(text2 || "").replace(/[［\[]\s*((?:[^\s［\]］\[]{1,20}\s+)?S\d{2,3}[^］\]\n]{0,80})\s*[］\]]/g, (_all, inner) => `${marks.push(citeHTML(inner, ctx)) - 1}`);
    return md(pre).replace(/\u0001(\d+)\u0002/g, (_, k) => marks[+k]);
  }
  function markLabels(root) {
    $$("blockquote, p, li", root).forEach((n) => {
      const t = (n.textContent || "").trim();
      if (/^【\s*AI\s*推测/.test(t)) n.classList.add("ai-guess");
      else if (/^【\s*AI\s*自己/.test(t)) n.classList.add("ai-own");
    });
  }
  function renderMentorMsgs() {
    const box = $("#mentorMsgs");
    bridge9?.stopTts();
    if (roundOn()) {
      bridge9?.renderRoundMsgs();
      return;
    }
    if (!M.cur) {
      box.innerHTML = '<div class="mentor-intro"><h3>老师工作台</h3><p>先点左上方的人像加号按钮：从媒体库的课蒸馏一位新老师，或导入已经蒸馏好的老师文件夹。</p></div>';
      return;
    }
    const msgs = M.chat && M.chat.messages || [];
    if (!msgs.length && M.cur.distill && !(M.cur.files.atoms && M.cur.files.persona)) {
      const st = M.cur.distill;
      const run = M.distill[M.cur.mentor.id];
      const label = {
        done: (x) => `已提取 ${x.points} 条`,
        todo: () => "待提取",
        changed: () => "字幕改过，要重新提取",
        missing: () => '<b style="color:var(--danger)">找不到字幕</b>'
      };
      safeSetHtml(
        box,
        `<div class="mentor-intro"><h3>蒸馏「${esc(M.cur.mentor.name)}」</h3>
      <p>${run ? "正在后台蒸馏，进度在上方。可以切到「课程」照常看课，做完会提示你。" : "还没蒸馏完。做完的课都存着，点「继续蒸馏」接着做，不会重复花钱。"}蒸馏好以后，就能在这里和他对话。</p>
      <ul class="ds-status">${st.lessons.map((x) => `<li><span>${x.sid}　${esc(x.title)}</span><span class="muted">${label[x.state](x)}</span>` + (run ? "" : `<button class="btn small" data-rm-sid="${x.sid}" title="去掉这节课">去掉</button>`) + "</li>").join("")}</ul>
      ${run ? "" : '<button class="btn primary" data-distill-go>继续蒸馏</button> <button class="btn" data-distill-edit>加课…</button>'}</div>`
      );
      return;
    }
    if (!msgs.length) {
      const src = M.cur.mentor.sources.map((s) => `<li>${s.sid}　${esc(s.title)}${s.found ? "" : '　<b style="color:var(--danger)">（找不到视频）</b>'}</li>`).join("");
      const egs = ["交易系统包括哪些方面？", "我的单笔风险应该怎么定？", "连续亏了好几笔，要不要改系统？", "你的课里有没有讲止盈怎么做？"];
      safeSetHtml(
        box,
        `<div class="mentor-intro"><h3>和${esc(M.cur.mentor.name)}对话</h3>
      <p>回答按「老师画像」和他的课程资料来写：课程里讲过的都带出处（如 <a class="cite">S02 19:54</a>），超出课程的会标<span class="ai-guess" style="display:inline;padding:1px 6px;margin:0">【AI 推测】</span>。</p>
      <p>他的课程：</p><ul>${src}</ul><p>可以这样问：</p>${egs.map((q) => `<button class="btn small ask-eg" data-eg="${esc(q)}">${esc(q)}</button>`).join("")}</div>`
      );
      return;
    }
    safeSetHtml(
      box,
      msgs.map((m, i) => m.role === "user" ? `<div class="msg user"><div class="bubble">${esc(m.content)}</div></div>` : `<div class="msg assistant" data-i="${i}"><div class="bubble md">${answerHTML(m.content)}</div><div class="msg-actions">
        <span class="msg-meta">${esc((m.model || "") + (m.time ? "　" + m.time.slice(5, 16) : ""))}</span>
        <button class="btn small fav-btn${m.saved ? " saved" : ""}" data-save="${i}" ${m.saved ? "disabled" : ""}>${m.saved ? "★ 已收藏" : "☆ 收藏"}</button>
        <button class="btn small" data-copy="${i}">复制</button></div></div>`).join("")
    );
    markLabels(box);
    box.scrollTop = box.scrollHeight;
  }
  async function mentorAsk(q) {
    if (roundOn()) {
      await bridge9?.roundAsk(q);
      return;
    }
    if (M.job) {
      api("cancel", { id: M.job }).catch(() => {
      });
      return;
    }
    q = String(q == null ? $("#mentorInput").value : q).trim();
    if (!q || !M.cur) return;
    const mid = M.cur.mentor.id;
    M.seq++;
    let cid = null;
    const box = $("#mentorMsgs");
    let renderer = null;
    let offItems = null;
    let offStat = null;
    try {
      if (!M.chat) M.chat = (await api("mentor_chat", { id: mid })).chat;
      cid = M.chat.id;
      M.chat.messages.push({ role: "user", content: q });
      $("#mentorInput").value = "";
      renderMentorMsgs();
      renderMentorHead();
      box.insertAdjacentHTML("beforeend", '<div class="msg assistant"><div class="bubble md typing">老师正在翻课程资料…</div></div>');
      const bubble = box.lastElementChild.firstElementChild;
      const r = await api("mentor_ask", { id: mid, cid, question: q });
      M.job = r.job;
      $("#mentorSend").textContent = "停止";
      let text2 = "";
      let since = 0;
      let wake = null;
      offItems = onEvent("job.items", (d) => {
        if (d?.id === r.job && wake) {
          const w = wake;
          wake = null;
          w();
        }
      });
      offStat = onEvent("job.status", (d) => {
        if (d?.id === r.job && wake) {
          const w = wake;
          wake = null;
          w();
        }
      });
      for (; ; ) {
        const { job } = await api("job", { id: r.job, since });
        since = job.total;
        if (job.items.length && M.chat && M.chat.id === cid) {
          text2 += job.items.join("");
          if (!renderer) {
            bubble.classList.remove("typing");
            renderer = new StreamMdRenderer(bubble, {
              renderFn: (t) => answerHTML(t),
              onAfterRender: markLabels,
              scrollBox: box
            });
          }
          renderer.update(text2);
        }
        if (job.status === "error") throw new Error(job.error);
        if (job.status !== "running") break;
        const waitMs = hasRecentPush(3e3) ? 1500 : 150;
        await new Promise((res) => {
          wake = res;
          setTimeout(() => {
            if (wake === res) {
              wake = null;
              res();
            }
          }, waitMs);
        });
      }
      renderer?.flush();
    } catch (e) {
      fail(e);
    } finally {
      offItems?.();
      offStat?.();
      renderer?.destroy();
      M.job = null;
      $("#mentorSend").textContent = "发送";
    }
    if (M.chat && M.chat.id === cid) {
      try {
        M.chat = (await api("mentor_chat", { id: mid, cid })).chat;
      } catch (_) {
      }
      renderMentorMsgs();
      renderMentorHead();
    }
    refreshMentorList();
  }
  async function mentorJump(mid, sid, t) {
    const ov = M.ov[mid] || (M.cur && M.cur.mentor.id === mid ? M.cur : null);
    const s = ov && ov.mentor.sources.find((x) => x.sid === sid);
    if (!s || !s.found) {
      toast(`找不到 ${sid} 的视频。可以右键老师「重新查找课程」`, { error: true });
      return;
    }
    const sec = +t || 0;
    switchView("course");
    if (S.path && S.path.toLowerCase() === s.path.toLowerCase() && S.mode !== "book") bridge9?.seek(sec, true);
    else {
      S.jumpTo = { path: s.path.toLowerCase(), t: sec };
      await bridge9?.openPath(s.path);
    }
    toast(`${ov.mentor.name} ${sid}《${s.title}》${fmt(sec)}`, { ms: 7e3 });
  }
  function favToast(msg, r) {
    toast(msg + (r.moved ? `（有 ${r.moved} 条你自己写的标注放在了那一节最后）` : ""), {
      ms: 8e3,
      action: { label: "在 Obsidian 中打开", run: () => api("reveal", { target: r.uri || r.file }) }
    });
  }
  async function importMentor() {
    let folder;
    try {
      folder = (await api("mentor_pick", {})).folder;
    } catch (e) {
      fail(e);
      return;
    }
    if (!folder) return;
    const btn = $("#mentorAdd");
    btn.disabled = true;
    const waitToast = toast("正在查找课程笔记…", { ms: 12e4 });
    try {
      const r = await api("mentor_add", { folder });
      M.list = r.mentors;
      const miss = r.mentor.sources.filter((s) => !s.found).length;
      toast(`已导入「${r.mentor.name}」：${r.mentor.sources.length} 节课` + (miss ? `，其中 ${miss} 节找不到视频` : ""), { ms: 8e3 });
      M.cur = null;
      await openMentor(r.mentor.id);
    } catch (e) {
      fail(e);
    } finally {
      waitToast.remove();
      btn.disabled = false;
    }
  }
  function libFolders() {
    const out = [];
    const walk = (nodes, depth) => {
      for (const n of nodes || []) {
        if (n.type !== "folder") continue;
        out.push({ path: n.path, name: n.name, depth, items: n.children || [] });
        walk(n.children, depth + 1);
      }
    };
    walk(S.lib || [], 0);
    return out;
  }
  var DISTILL_BOOK_EXT = /* @__PURE__ */ new Set(["pdf", "docx", "doc", "txt", "md", "epub", "mobi", "azw3", "azw", "pptx", "ppt"]);
  function lessonsUnder(folderPath) {
    const out = [];
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (n.type === "folder") walk(n.children);
        else if (!n.book && !DISTILL_BOOK_EXT.has(String(n.ext || "").toLowerCase())) out.push(n);
      }
    };
    const find = (nodes) => {
      for (const n of nodes || []) {
        if (n.type === "folder" && n.path === folderPath) return n;
        if (n.type === "folder") {
          const f = find(n.children);
          if (f) return f;
        }
      }
    };
    const root = find(S.lib || []);
    if (root) walk(root.children);
    return out;
  }
  async function openDistill(preset = {}) {
    if (!S.settings?.obsidian?.vault) {
      try {
        const r = await api("settings", {});
        if (r?.settings) S.settings = r.settings;
      } catch (_) {
      }
    }
    const folders = libFolders();
    if (!folders.length) {
      toast("媒体库里还没有文件夹。先切到「课程」，添加课程所在的文件夹", { error: true });
      return;
    }
    const dlg = $("#dlgDistill");
    const add = preset.mid ? M.list.find((x) => x.id === preset.mid) : null;
    $("#dsTitle").textContent = add ? `为「${add.name}」加课` : "从媒体库蒸馏一位老师";
    $("#dsName").value = add ? add.name : preset.name || "";
    $("#dsName").disabled = !!add;
    const dsNote = $("#dsNote");
    if (dsNote) dsNote.hidden = !!add;
    let targetTimer = null;
    const syncTarget = () => {
      clearTimeout(targetTimer);
      const el = $("#dsTarget");
      if (!el) return;
      const nm = ($("#dsName")?.value || "").trim();
      if (!nm) {
        el.textContent = "";
        return;
      }
      targetTimer = setTimeout(async () => {
        try {
          const r = await api("distill_target", { name: nm });
          if (($("#dsName")?.value || "").trim() !== nm) return;
          el.textContent = `结果写到：${r.folder}` + (r.files?.length ? `（那里已经有 ${r.files.length} 份文件。蒸馏完会先备份，再覆盖观点库、课程蒸馏、老师画像这三份，别的文件不动）` : "");
        } catch (e) {
          el.textContent = e?.message || String(e);
        }
      }, 250);
    };
    $("#dsName").oninput = syncTarget;
    syncTarget();
    const dsFolder = $("#dsFolder");
    dsFolder.innerHTML = folders.map((f) => `<option value="${esc(f.path)}">${"　".repeat(f.depth)}${esc(f.name)}</option>`).join("");
    if (preset.folder && folders.some((f) => f.path === preset.folder)) {
      dsFolder.value = preset.folder;
    } else {
      const withLessons = folders.find((f) => lessonsUnder(f.path).some((n) => (n.subs || 0) > 0)) || folders.find((f) => lessonsUnder(f.path).length);
      if (withLessons) dsFolder.value = withLessons.path;
    }
    const have = new Set(add ? add.sources.map((s) => s.path.toLowerCase()) : []);
    const chosen = /* @__PURE__ */ new Set();
    const drawList = () => {
      const ls = lessonsUnder(dsFolder.value).filter((n) => !have.has(n.path.toLowerCase()));
      $("#dsList").innerHTML = ls.length ? ls.map((n) => {
        const hasSubs = (n.subs || 0) > 0;
        const why = hasSubs ? n.summary ? "有字幕和课程重点" : "有字幕（还没有课程重点）" : "还没有字幕，先生成字幕";
        return `<label class="ds-item${hasSubs ? "" : " off"}"><input type="checkbox" data-p="${esc(n.path)}" data-path="${esc(n.path)}" ${hasSubs && (chosen.has(n.path) || !add) ? "checked" : ""} ${hasSubs ? "" : "disabled"}><span class="ds-name">${esc(n.name)}</span><small class="muted">${why}</small></label>`;
      }).join("") : '<div class="muted">这个文件夹里没有可用的课</div>';
      if (!add) ls.forEach((n) => {
        if ((n.subs || 0) > 0) chosen.add(n.path);
      });
      count();
    };
    const count = () => {
      const n = $$("#dsList input:checked").length;
      $("#dsCount").textContent = `已选 ${n} 节`;
      const dsCost = $("#dsCost");
      if (dsCost) dsCost.textContent = n ? `大约会调用 AI ${n + 3} 次（每节课 1 次 + 合并 + 写画像）。` : "";
    };
    dsFolder.onchange = () => {
      chosen.clear();
      drawList();
    };
    $("#dsList").onchange = (e) => {
      const p = e.target.dataset.p;
      if (p) {
        if (e.target.checked) chosen.add(p);
        else chosen.delete(p);
        count();
      }
    };
    $("#dsAll").onclick = () => {
      $$("#dsList input").forEach((b) => {
        if (!b.disabled) {
          b.checked = true;
          chosen.add(b.dataset.p);
        }
      });
      count();
    };
    $("#dsNone").onclick = () => {
      $$("#dsList input").forEach((b) => {
        b.checked = false;
        chosen.delete(b.dataset.p);
      });
      count();
    };
    drawList();
    $("#dsOk").textContent = add ? "加进去并继续蒸馏" : "开始蒸馏";
    $("#dsOk").onclick = (e) => {
      if (!add && !$("#dsName").value.trim()) {
        e.preventDefault();
        toast("请填老师名字", { error: true });
        return;
      }
      if (!$$("#dsList input:checked").length) {
        e.preventDefault();
        toast("至少选一节课", { error: true });
      }
    };
    dlg.returnValue = "";
    dlg.showModal();
    dlg.onclose = async () => {
      if (dlg.returnValue !== "ok") return;
      const paths = $$("#dsList input:checked").map((b) => b.dataset.p);
      try {
        const r = await api(add ? "distill_add" : "distill_create", add ? { id: add.id, paths } : { name: $("#dsName").value.trim(), paths });
        const mid = add ? add.id : r.mentor.id;
        await refreshMentorList();
        await openMentor(mid);
        await startDistill(mid);
      } catch (err) {
        fail(err);
      }
    };
  }
  async function startDistill(mid) {
    try {
      let r = await api("distill_start", { id: mid });
      if (r.conflict) {
        const ok = await showConfirm(
          `这几份文件在上次蒸馏之后，在 Obsidian 里改过：

${r.conflict.join("\n")}

继续蒸馏会覆盖它们（覆盖前备份）。继续吗？`,
          { title: "Obsidian 文件被修改过", okText: "继续蒸馏" }
        );
        if (!ok) return;
        r = await api("distill_start", { id: mid, force: true });
      }
      M.distill[mid] = { job: r.job, progress: 0, message: "准备…" };
      renderMentorHead();
      renderMentorMsgs();
      toast("开始蒸馏：在后台做，可以切到「课程」照常看课", { ms: 6e3 });
      pollDistill();
    } catch (e) {
      fail(e);
    }
  }
  function renderDistillBar() {
    const d = M.cur && M.distill[M.cur.mentor.id];
    $("#mentorDistill").hidden = !d;
    if (!d) return;
    $("#mdMsg").textContent = `蒸馏中 ${Math.round((d.progress || 0) * 100)}%：${d.message || ""}`;
    $("#mdBar").style.width = Math.round((d.progress || 0) * 100) + "%";
  }
  async function pollDistill() {
    if (M.polling) return;
    M.polling = true;
    try {
      while (Object.keys(M.distill).length) {
        for (const [mid, d] of Object.entries(M.distill)) {
          let job;
          try {
            job = (await api("job", { id: d.job, since: 1e9 })).job;
          } catch (e) {
            job = { status: "error", error: e.message || String(e) };
          }
          if (!job) job = { status: "error", error: "后台任务不见了" };
          d.progress = job.progress;
          d.message = job.message;
          $$(`.mt-teacher[data-mid="${cssEsc(mid)}"] .mt-tag`).forEach((el) => {
            el.textContent = `蒸馏中 ${Math.round((d.progress || 0) * 100)}%`;
          });
          if (job.status === "running") continue;
          delete M.distill[mid];
          const name = (M.list.find((x) => x.id === mid) || {}).name || "";
          if (job.status === "done") {
            const r = job.result;
            toast(`「${name}」蒸馏好了：${r.lessons} 节课、${r.points} 条观点`, {
              ms: 15e3,
              action: { label: "打开文件夹", run: () => api("reveal", { target: r.files[0] }) }
            });
          } else if (job.status === "cancelled") {
            toast(`「${name}」的蒸馏停下了`, { ms: 8e3 });
          } else {
            toast(`「${name}」蒸馏没做完：${job.error}`, { error: true, ms: 15e3 });
          }
          await refreshMentorList();
          if (M.cur && M.cur.mentor.id === mid && !roundOn()) {
            const cid = M.chat && M.chat.id;
            M.cur = null;
            await openMentor(mid, cid);
          }
        }
        renderDistillBar();
        await new Promise((r) => setTimeout(r, hasRecentPush(3e3) ? 2500 : 1e3));
      }
    } finally {
      M.polling = false;
      renderDistillBar();
    }
  }
  function bindMentor(b) {
    bridge9 = b;
    $("#libTabs").onclick = (e) => {
      const btn = e.target.closest(".lib-tab");
      if (btn) switchView(btn.dataset.view);
    };
    $("#mentorSend").onclick = () => mentorAsk();
    $("#mentorInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        mentorAsk();
      }
    });
    $("#mentorNew").onclick = () => {
      if (M.cur) {
        M.chat = null;
        renderMentorHead();
        renderMentorMsgs();
        renderMentorList();
        $("#mentorInput").focus();
      }
    };
    $("#mentorTts").onclick = () => $("#btnTts")?.click();
    $("#mdStop").onclick = () => {
      const d = M.cur && M.distill[M.cur.mentor.id];
      if (d) api("cancel", { id: d.job }).catch(() => {
      });
    };
    $("#mentorMsgs").addEventListener("click", async (e) => {
      const target = e.target;
      const c = target.closest("a.cite");
      if (c) {
        if (!c.classList.contains("bad") && c.dataset.sid) mentorJump(c.dataset.mid || M.cur && M.cur.mentor.id, c.dataset.sid, c.dataset.t);
        return;
      }
      if (roundOn()) return;
      const eg = target.closest("[data-eg]");
      if (eg) {
        mentorAsk(eg.dataset.eg);
        return;
      }
      const sv = target.closest("[data-save]");
      if (sv && M.chat) {
        try {
          const r = await api("mentor_save", { id: M.cur.mentor.id, cid: M.chat.id, index: +(sv.dataset.save || 0) });
          M.chat = r.chat;
          renderMentorMsgs();
          renderMentorHead();
          favToast("已收藏到 Obsidian 的「对话精选」", r);
        } catch (err) {
          fail(err);
        }
        return;
      }
      if (target.closest("[data-distill-go]")) {
        startDistill(M.cur.mentor.id);
        return;
      }
      if (target.closest("[data-distill-edit]")) {
        openDistill({ mid: M.cur.mentor.id });
        return;
      }
      const rm = target.closest("[data-rm-sid]");
      if (rm) {
        if (!await showConfirm(`不用 ${rm.dataset.rmSid} 这节课了？它的编号空着，不给别的课用。`, { okText: "去掉", danger: true })) return;
        try {
          M.cur.distill = await api("distill_remove_lesson", { id: M.cur.mentor.id, sid: rm.dataset.rmSid });
          renderMentorMsgs();
          refreshMentorList();
        } catch (err) {
          fail(err);
        }
        return;
      }
      const cp = target.closest("[data-copy]");
      if (cp && M.chat) {
        try {
          await navigator.clipboard.writeText(M.chat.messages[+(cp.dataset.copy || 0)].content);
          toast("已复制");
        } catch (err) {
          fail(err);
        }
      }
    });
    $("#mentorMsgs").addEventListener("mouseover", async (e) => {
      const c = e.target.closest("a.cite");
      if (!c || c.title || c.classList.contains("bad") || !c.dataset.sid) return;
      const mid = c.dataset.mid || M.cur && M.cur.mentor.id;
      const ov = M.ov[mid];
      if (!ov) return;
      const a = c.dataset.aid && ov.atoms[c.dataset.aid];
      if (a) {
        c.title = `${ov.mentor.name} ${c.dataset.aid}（${a.src}）
${a.text}

点一下跳到视频`;
        return;
      }
      const key = mid + "@" + c.dataset.sid + "@" + c.dataset.t;
      if (!M.quotes[key]) {
        try {
          M.quotes[key] = await api("mentor_quote", { id: mid, sid: c.dataset.sid, t: +(c.dataset.t || 0) });
        } catch (_) {
          return;
        }
      }
      const q = M.quotes[key];
      c.title = `《${q.title}》
${q.text || "（这一处没有字幕）"}

点一下跳到视频`;
    });
    $("#mentorAdd").onclick = (e) => {
      e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      showCtx(r.left, r.bottom + 4, `<button class="menu-item" data-a="distill">从媒体库的课蒸馏一位新老师…</button>
      <button class="menu-item" data-a="import">导入已经蒸馏好的老师文件夹…</button>
      <div class="menu-sep"></div>
      <button class="menu-item" data-a="round">新建圆桌讨论（几位老师一起讨论）…</button>
      <button class="menu-item" data-a="topic">新建主题蒸馏（比较几位老师）…</button>`, (m) => {
        $("[data-a=distill]", m).onclick = () => {
          hideCtx();
          openDistill({});
        };
        $("[data-a=import]", m).onclick = () => {
          hideCtx();
          importMentor();
        };
        $("[data-a=round]", m).onclick = () => {
          hideCtx();
          bridge9?.openMulti("round");
        };
        $("[data-a=topic]", m).onclick = () => {
          hideCtx();
          bridge9?.openMulti("topic");
        };
      });
    };
    $("#mentorList").addEventListener("click", (e) => {
      const target = e.target;
      const c = target.closest(".mt-chat[data-cid]");
      if (c) {
        openMentor(c.dataset.mid, c.dataset.cid);
        return;
      }
      const t = target.closest(".mt-teacher");
      if (t) openMentor(t.dataset.mid);
    });
    $("#mentorList").addEventListener("contextmenu", (e) => {
      const target = e.target;
      const c = target.closest(".mt-chat[data-cid]");
      const t = target.closest(".mt-teacher");
      if (!c && !t) return;
      e.preventDefault();
      if (c) {
        showCtx(e.clientX, e.clientY, '<button class="menu-item" data-a="rename">改名…</button><button class="menu-item danger" data-a="del">删除这个对话</button>', (m) => {
          $("[data-a=rename]", m).onclick = async () => {
            hideCtx();
            const now = (M.list.find((x) => x.id === c.dataset.mid)?.chats.find((x) => x.id === c.dataset.cid) || {}).title || "";
            const name2 = (await showPrompt("对话改名：", now, { title: "对话改名" }) || "").trim();
            if (!name2) return;
            try {
              await api("mentor_chat_rename", { id: c.dataset.mid, cid: c.dataset.cid, title: name2 });
              if (M.chat && M.chat.id === c.dataset.cid) {
                M.chat.title = name2;
                renderMentorHead();
              }
              refreshMentorList();
            } catch (err) {
              fail(err);
            }
          };
          $("[data-a=del]", m).onclick = async () => {
            hideCtx();
            if (!await showConfirm("删除这个对话？删除后找不回来。", { okText: "删除", danger: true })) return;
            try {
              await api("mentor_chat_delete", { id: c.dataset.mid, cid: c.dataset.cid });
              if (M.chat && M.chat.id === c.dataset.cid) {
                M.chat = null;
                renderMentorHead();
                renderMentorMsgs();
              }
              refreshMentorList();
            } catch (err) {
              fail(err);
            }
          };
        });
        return;
      }
      const me = M.list.find((x) => x.id === t.dataset.mid);
      const name = me ? me.name : "";
      showCtx(e.clientX, e.clientY, `${me?.distilled ? `<button class="menu-item" data-a="up">${me.distill_done ? "更新蒸馏（加课 / 重提取）…" : "继续蒸馏"}</button>` : ""}
      <button class="menu-item" data-a="rescan">重新查找课程视频</button>
      <button class="menu-item" data-a="reveal">打开老师的 Obsidian 文件夹</button>
      <button class="menu-item" data-a="clear">清空和他的全部对话</button>
      <button class="menu-item danger" data-a="remove">从老师工作台移除</button>`, (m) => {
        const up = $("[data-a=up]", m);
        if (up) up.onclick = () => {
          hideCtx();
          if (me.distill_done) openDistill({ mid: t.dataset.mid });
          else startDistill(t.dataset.mid);
        };
        $("[data-a=rescan]", m).onclick = async () => {
          hideCtx();
          try {
            const r = await api("mentor_refresh", { id: t.dataset.mid });
            if (M.cur && M.cur.mentor.id === t.dataset.mid) M.cur = r;
            await refreshMentorList();
            renderMentorMsgs();
            toast(`找到 ${r.mentor.sources.filter((s) => s.found).length}/${r.mentor.sources.length} 节课程视频`);
          } catch (err) {
            fail(err);
          }
        };
        $("[data-a=reveal]", m).onclick = () => {
          hideCtx();
          if (me) api("reveal", { target: me.folder });
        };
        $("[data-a=clear]", m).onclick = async () => {
          hideCtx();
          if (!await showConfirm(`清空和「${name}」的全部对话？`, { okText: "清空", danger: true })) return;
          try {
            await api("mentor_chat_delete", { id: t.dataset.mid, all: true });
            if (M.cur && M.cur.mentor.id === t.dataset.mid) {
              M.chat = null;
              renderMentorHead();
              renderMentorMsgs();
            }
            refreshMentorList();
          } catch (err) {
            fail(err);
          }
        };
        $("[data-a=remove]", m).onclick = async () => {
          hideCtx();
          if (!await showConfirm(`从老师工作台移除「${name}」？Obsidian 里的数据不会删。`, { okText: "移除", danger: true })) return;
          try {
            await api("mentor_remove", { id: t.dataset.mid });
            if (M.cur && M.cur.mentor.id === t.dataset.mid) {
              M.cur = null;
              M.chat = null;
            }
            await loadMentors();
          } catch (err) {
            fail(err);
          }
        };
      });
    });
    let searchTimer = null;
    let searchSeq = 0;
    $("#mentorSearch").addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      const seq = ++searchSeq;
      const q = e.target.value.trim();
      if (!q) {
        M.searchHits = null;
        renderMentorList();
        return;
      }
      searchTimer = setTimeout(async () => {
        const hits = {};
        for (const m of M.list) {
          try {
            hits[m.id] = (await api("mentor_chats", { id: m.id, q })).chats;
          } catch (_) {
            hits[m.id] = [];
          }
          if (seq !== searchSeq) return;
        }
        if (seq !== searchSeq) return;
        M.searchHits = hits;
        renderMentorList();
      }, 250);
    });
    $("#mentorFav").onclick = async () => {
      if (!M.cur) return;
      try {
        const info = await api("mentor_favorites", { id: M.cur.mentor.id });
        if (info.uri) api("reveal", { target: info.uri });
        else if (info.exists) api("reveal", { target: info.file });
        else toast("还没有收藏过。觉得好的回答点它下面的「☆ 收藏」");
      } catch (e) {
        fail(e);
      }
    };
    $("#mentorSaveAll").onclick = async () => {
      if (!M.cur || !M.chat) return;
      try {
        const r = await api("mentor_save_all", { id: M.cur.mentor.id, cid: M.chat.id });
        M.chat = r.chat;
        renderMentorMsgs();
        renderMentorHead();
        if (r.count) favToast(`收藏了 ${r.count} 条回答到 Obsidian 的「对话精选」`, r);
        else toast("这个对话里的回答都已经收藏过了");
      } catch (e) {
        fail(e);
      }
    };
  }

  // src/modules/round.ts
  var R = {
    mode: null,
    round: null,
    topic: null,
    rounds: [],
    topics: [],
    folders: [],
    job: null,
    tjobs: {},
    tpolling: false
  };
  async function loadRounds() {
    try {
      const r = await api("round_list");
      R.rounds = r.rounds;
      R.topics = r.topics;
      R.folders = r.folders;
    } catch (_) {
    }
    for (const t of R.topics) {
      if (t.running && !R.tjobs[t.id]) R.tjobs[t.id] = { job: t.running, progress: 0, message: "正在蒸馏…" };
    }
    if (Object.keys(R.tjobs).length) pollTopics();
  }
  async function refreshRounds() {
    await loadRounds();
    renderMentorList();
  }
  function roundListHTML(q) {
    const hit = (s) => !q || String(s).toLowerCase().includes(q.toLowerCase());
    const names = (ps) => ps.map((p) => p.name).join("、");
    const rs = R.rounds.filter((r) => hit(r.title + r.names.join("")));
    const ts = R.topics.filter((t) => hit(t.topic + names(t.people)));
    return '<div class="mt-sep"></div><div class="mt-section" data-new="round"><span>圆桌讨论</span><span class="grow"></span><span class="muted">＋ 新建</span></div>' + rs.map((r) => `<div class="mt-chat rt-item ${R.mode === "round" && R.round && R.round.id === r.id ? "active" : ""}" data-rid="${r.id}">${esc(r.title)}<small>${esc(r.names.join("、"))}</small></div>`).join("") + '<div class="mt-section" data-new="topic"><span>主题蒸馏</span><span class="grow"></span><span class="muted">＋ 新建</span></div>' + ts.map((t) => {
      const d = R.tjobs[t.id];
      return `<div class="mt-chat tp-item ${R.mode === "topic" && R.topic && R.topic.topic.id === t.id ? "active" : ""}" data-tid="${t.id}">${esc(t.topic)}<small class="tp-tag">${d ? `蒸馏中 ${Math.round((d.progress || 0) * 100)}%` : t.done ? esc(names(t.people)) : "没做完"}</small></div>`;
    }).join("");
  }
  async function ensureOv(mids) {
    for (const mid of mids) {
      if (!M.ov[mid]) {
        try {
          M.ov[mid] = await api("mentor_open", { id: mid });
        } catch (_) {
        }
      }
    }
  }
  function roundNames() {
    const o = {};
    (R.mode === "round" && R.round ? R.round.people : R.topic ? R.topic.topic.people : []).forEach((p) => {
      o[p.name] = p.mid;
    });
    return o;
  }
  function leaveRound() {
    R.mode = null;
    R.round = null;
    R.topic = null;
    renderMentorHead();
    renderMentorMsgs();
  }
  var readyMentors = () => M.list.filter((m) => !(m.distilled && !m.distill_done));
  function openMulti(kind, preset = {}) {
    const ms = readyMentors();
    const topic = kind === "topic";
    if (ms.length < 2) {
      toast(`至少要有两位蒸馏好的老师，才能${topic ? "做主题蒸馏" : "开圆桌讨论"}`, { error: true });
      return;
    }
    const dlg = $("#dlgMulti");
    $("#mlTitle").textContent = topic ? preset.id ? `重新蒸馏「${preset.topic}」` : "新建主题蒸馏" : "新建圆桌讨论";
    $("#mlInfo").textContent = topic ? "AI 从每位老师的观点库里找出和这个主题相关的内容，比较他们分别怎么说，写进 Obsidian。" : "就一个问题请几位老师一起讨论：每位老师只用自己的课程各自回答，然后 AI 总结共识和分歧。";
    $$(".topic-only", dlg).forEach((el) => {
      el.hidden = !topic;
    });
    $("#mlTopic").value = preset.topic || "";
    $("#mlNote").value = preset.note || "";
    const mlFolder = $("#mlFolder");
    mlFolder.innerHTML = R.folders.map((f) => `<option>${esc(f)}</option>`).join("");
    if (preset.folder) mlFolder.value = preset.folder;
    const sel = new Set(preset.mids || []);
    $("#mlList").innerHTML = ms.map((m) => `<label class="ds-item"><input type="checkbox" data-mid="${m.id}" ${sel.has(m.id) || !preset.mids && ms.length <= 4 ? "checked" : ""}><span class="ds-name">${esc(m.name)}</span><small class="muted">${(m.sources || []).length} 节课</small></label>`).join("");
    const picked = () => $$("#mlList input:checked").map((b) => b.dataset.mid);
    const count = () => {
      const n = picked().length;
      $("#mlCount").textContent = `已选 ${n} 位`;
      $("#mlCost").textContent = topic ? `会调用 AI ${n + 1} 次，在后台做。` : `每提一个问题调用 AI ${n + 1} 次。`;
    };
    $("#mlList").onchange = count;
    count();
    $("#mlOk").textContent = topic ? "开始蒸馏" : "开始讨论";
    $("#mlOk").onclick = (e) => {
      if (picked().length < 2) {
        e.preventDefault();
        toast("请至少选两位老师", { error: true });
        return;
      }
      if (topic && !$("#mlTopic").value.trim()) {
        e.preventDefault();
        toast("请填主题", { error: true });
      }
    };
    dlg.returnValue = "";
    dlg.showModal();
    dlg.onclose = async () => {
      if (dlg.returnValue !== "ok") return;
      try {
        if (topic) {
          const r = await api("topic_start", { id: preset.id, topic: $("#mlTopic").value.trim(), note: $("#mlNote").value.trim(), folder: mlFolder.value, mentors: picked() });
          R.tjobs[r.topic.id] = { job: r.job, progress: 0, message: "准备…" };
          await refreshRounds();
          await openTopic(r.topic.id);
          pollTopics();
          toast("开始主题蒸馏：在后台做，可以照常看课", { ms: 6e3 });
        } else {
          const r = await api("round_new", { mentors: picked() });
          await refreshRounds();
          await openRound(r.chat.id);
          $("#mentorInput").focus();
        }
      } catch (err) {
        fail(err);
      }
    };
  }
  async function openRound(cid) {
    const seq = ++M.seq;
    try {
      const r = await api("round_load", { cid });
      if (seq !== M.seq) return;
      await ensureOv(r.chat.people.map((p) => p.mid));
      if (seq !== M.seq) return;
      R.mode = "round";
      R.round = r.chat;
      R.topic = null;
      renderMentorHead();
      renderMentorMsgs();
      renderMentorList();
      if (r.running && !R.job) followRound(r.running);
    } catch (e) {
      if (seq === M.seq) fail(e);
    }
  }
  function renderRoundHead() {
    const round = R.mode === "round";
    $("#roundTools").hidden = !round;
    $("#topicTools").hidden = round;
    $("#mentorDistill").hidden = true;
    $("#mentorModel").textContent = $("#aiModel")?.textContent || "";
    if (round) {
      const c = R.round;
      const names = c.people.map((p) => p.name).join("、");
      const answered = c.messages.some((x) => x.role === "teacher");
      $("#mentorName").textContent = "圆桌讨论";
      $("#mentorChatTitle").textContent = names + (c.title && c.title !== "新的圆桌讨论" ? "　" + c.title : "");
      $("#rtReply").disabled = !!R.job || !answered;
      $("#rtSummary").disabled = !!R.job || !answered;
      $("#rtSave").disabled = !answered;
      $("#rtSave").textContent = c.saved ? "★ 更新 Obsidian 里的" : "★ 收藏到 Obsidian";
      $("#mentorInput").disabled = false;
      $("#mentorSend").disabled = false;
      $("#mentorInput").placeholder = `向${names}提问，几位老师各自回答…（Enter 发送，Shift+Enter 换行）`;
    } else {
      const t = R.topic.topic;
      $("#mentorName").textContent = "主题蒸馏";
      $("#mentorChatTitle").textContent = `${t.topic}　${t.people.map((p) => p.name).join("、")}`;
      $("#tpOpen").disabled = !R.topic.text;
      $("#tpRedo").disabled = !!R.tjobs[t.id];
      $("#mentorInput").disabled = true;
      $("#mentorSend").disabled = true;
      $("#mentorInput").placeholder = "主题蒸馏是一份文档，不能在这里对话";
    }
  }
  function roundMsgHTML(x, i) {
    if (x.role === "user") return `<div class="msg user"><div class="bubble">${esc(x.content)}</div></div>`;
    const sum = x.role === "summary";
    const who = sum ? "AI 总结<small>不是任何一位老师的原话，是 AI 归纳的</small>" : esc(x.name) + (x.round === 2 ? "<small>回应其他老师</small>" : "");
    return `<div class="msg assistant ${sum ? "rt-summary" : "rt-teacher"}" data-i="${i}"><div class="rt-who">${who}</div><div class="bubble md">${answerHTML(x.content, sum ? { names: roundNames() } : { mid: x.mid })}</div><div class="msg-actions"><span class="msg-meta">${esc((x.model || "") + (x.time ? "　" + x.time.slice(5, 16) : ""))}</span>` + (i >= 0 ? `<button class="btn small" data-rcopy="${i}">复制</button>` : "") + "</div></div>";
  }
  function renderRoundMsgs() {
    const box = $("#mentorMsgs");
    const c = R.round;
    if (R.mode === "topic") {
      renderTopic();
      return;
    }
    if (!c.messages.length) {
      const names = c.people.map((p) => p.name).join("、");
      const egs = ["交易系统应该包括哪些部分？", "单笔风险应该怎么定？", "连续亏损的时候该怎么办？"];
      safeSetHtml(
        box,
        `<div class="mentor-intro"><h3>圆桌讨论：${esc(names)}</h3>
      <p>提一个问题，几位老师各自<b>只用自己的课程</b>回答，然后 AI 总结共识、分歧和各自的条件。</p>
      <p>可以这样问：</p>${egs.map((q) => `<button class="btn small ask-eg" data-reg="${esc(q)}">${esc(q)}</button>`).join("")}</div>`
      );
      return;
    }
    safeSetHtml(box, c.messages.map(roundMsgHTML).join(""));
    markLabels(box);
    box.scrollTop = box.scrollHeight;
  }
  async function roundAsk(q) {
    if (R.mode !== "round") return;
    if (R.job) {
      api("cancel", { id: R.job }).catch(() => {
      });
      return;
    }
    q = String(q == null ? $("#mentorInput").value : q).trim();
    if (!q) return;
    try {
      const r = await api("round_ask", { cid: R.round.id, question: q });
      $("#mentorInput").value = "";
      R.round = r.chat;
      renderRoundMsgs();
      await followRound(r.job);
    } catch (e) {
      fail(e);
    }
  }
  async function roundAction(name) {
    if (!R.round || R.job) return;
    try {
      const r = await api(name, { cid: R.round.id });
      await followRound(r.job);
    } catch (e) {
      fail(e);
    }
  }
  async function followRound(jobId) {
    const cid = R.round.id;
    const live = {};
    R.job = jobId;
    renderMentorHead();
    let since = 0;
    let wake = null;
    const offItems = onEvent("job.items", (d) => {
      if (d?.id === jobId && wake) {
        const w = wake;
        wake = null;
        w();
      }
    });
    const offStat = onEvent("job.status", (d) => {
      if (d?.id === jobId && wake) {
        const w = wake;
        wake = null;
        w();
      }
    });
    const ensureLiveEl = (box, who, meta) => {
      let l = live[who];
      if (!l) l = live[who] = { el: null, text: "", meta: meta || { role: who === "summary" ? "summary" : "teacher", name: "", mid: who, round: 1 }, renderer: null };
      else if (meta) l.meta = meta;
      if (!l.el || !l.el.isConnected) {
        box.insertAdjacentHTML("beforeend", roundMsgHTML({ role: l.meta.role, name: l.meta.name, mid: l.meta.mid, round: l.meta.round, content: "" }, -1));
        l.el = box.lastElementChild;
      }
      return l;
    };
    const ensureLiveRenderer = (box, who, l) => {
      if (!l.renderer && l.el) {
        const b = $(".bubble", l.el);
        l.renderer = new StreamMdRenderer(b, {
          renderFn: (t) => answerHTML(t, who === "summary" ? { names: roundNames() } : { mid: who }),
          onAfterRender: markLabels,
          scrollBox: box
        });
      }
      return l.renderer;
    };
    try {
      for (; ; ) {
        const { job } = await api("job", { id: jobId, since });
        since = job.total;
        const here = R.mode === "round" && R.round && R.round.id === cid;
        const box = $("#mentorMsgs");
        if (here) {
          for (const [who, l] of Object.entries(live)) {
            if (!l.el || !l.el.isConnected) {
              l.renderer?.destroy();
              l.renderer = null;
              ensureLiveEl(box, who);
              const b = $(".bubble", l.el);
              if (l.text) {
                b.classList.remove("typing");
                ensureLiveRenderer(box, who, l)?.update(l.text);
              } else {
                b.classList.add("typing");
                b.textContent = l.meta.role === "summary" ? "AI 正在总结…" : `${l.meta.name}正在翻课程资料…`;
              }
            }
          }
        }
        for (const it of job.items) {
          if (!it || typeof it !== "object") continue;
          if (it.kind === "start") {
            live[it.who]?.renderer?.destroy();
            const meta = { role: it.role, name: it.name, mid: it.who, round: it.round };
            live[it.who] = { el: null, text: "", meta, renderer: null };
            if (here) {
              const l = ensureLiveEl(box, it.who, meta);
              const b = $(".bubble", l.el);
              b.classList.add("typing");
              b.textContent = it.role === "summary" ? "AI 正在总结…" : `${it.name}正在翻课程资料…`;
            }
          } else if (it.kind === "text" || it.kind === "reset") {
            const l = live[it.who] || ensureLiveEl(box, it.who);
            l.text = it.kind === "reset" ? "" : l.text + (it.text || "");
            if (here) {
              ensureLiveEl(box, it.who);
              const b = $(".bubble", l.el);
              if (l.text) {
                b.classList.remove("typing");
                ensureLiveRenderer(box, it.who, l)?.update(l.text);
              } else if (l.renderer) {
                l.renderer.update("");
              }
            }
          }
        }
        if (job.status === "error") throw new Error(job.error);
        if (job.status !== "running") break;
        const waitMs = hasRecentPush(3e3) ? 1500 : 200;
        await new Promise((res) => {
          wake = res;
          setTimeout(() => {
            if (wake === res) {
              wake = null;
              res();
            }
          }, waitMs);
        });
      }
      Object.values(live).forEach((l) => l.renderer?.flush());
    } catch (e) {
      fail(e);
    } finally {
      offItems();
      offStat();
      Object.values(live).forEach((l) => l.renderer?.destroy());
      R.job = null;
      try {
        const r = await api("round_load", { cid });
        if (R.mode === "round" && R.round && R.round.id === cid) R.round = r.chat;
      } catch (_) {
      }
      renderMentorHead();
      if (R.mode === "round" && R.round && R.round.id === cid) renderRoundMsgs();
      refreshRounds();
    }
  }
  async function openTopic(id) {
    const seq = ++M.seq;
    try {
      const r = await api("topic_get", { id });
      if (seq !== M.seq) return;
      await ensureOv(r.topic.people.map((p) => p.mid));
      if (seq !== M.seq) return;
      R.mode = "topic";
      R.topic = r;
      R.round = null;
      renderMentorHead();
      renderMentorMsgs();
      renderMentorList();
    } catch (e) {
      if (seq === M.seq) fail(e);
    }
  }
  function renderTopic() {
    const box = $("#mentorMsgs");
    const t = R.topic.topic;
    const d = R.tjobs[t.id];
    if (!R.topic.text) {
      box.innerHTML = `<div class="mentor-intro"><h3>主题蒸馏：${esc(t.topic)}</h3>
      <p>${d ? `正在蒸馏（${Math.round((d.progress || 0) * 100)}%）：${esc(d.message || "")}` : "这份主题蒸馏还没完成。点上方「重新蒸馏」接着做。"}</p></div>`;
      return;
    }
    safeSetHtml(box, `<div class="mentor-doc md">${answerHTML(R.topic.text, { names: roundNames() })}</div>`);
    markLabels(box);
    box.scrollTop = 0;
  }
  function redoTopic(tp) {
    openMulti("topic", { id: tp.id, topic: tp.topic, note: tp.note, folder: tp.folder, mids: tp.people.map((p) => p.mid) });
  }
  async function pollTopics() {
    if (R.tpolling) return;
    R.tpolling = true;
    try {
      while (Object.keys(R.tjobs).length) {
        for (const [tid, d] of Object.entries(R.tjobs)) {
          let job;
          try {
            job = (await api("job", { id: d.job, since: 1e9 })).job;
          } catch (e) {
            job = { status: "error", error: e.message || String(e) };
          }
          if (!job) job = { status: "error", error: "后台任务不见了" };
          d.progress = job.progress;
          d.message = job.message;
          $$(`.tp-item[data-tid="${tid}"] .tp-tag`).forEach((el) => {
            el.textContent = `蒸馏中 ${Math.round((d.progress || 0) * 100)}%`;
          });
          if (R.mode === "topic" && R.topic && R.topic.topic.id === tid && !R.topic.text) renderTopic();
          if (job.status === "running") continue;
          delete R.tjobs[tid];
          if (job.status === "done") {
            const tName = job.result?.topic?.topic || job.result?.topic || "";
            toast(`主题蒸馏「${tName}」写好了`, { ms: 15e3, action: { label: "打开文件", run: () => api("reveal", { target: job.result.file }) } });
          } else {
            toast(`主题蒸馏没做完：${job.error || "已停止"}`, { error: true, ms: 12e3 });
          }
          await refreshRounds();
          if (R.mode === "topic" && R.topic && R.topic.topic.id === tid) await openTopic(tid);
        }
        await new Promise((r) => setTimeout(r, hasRecentPush(3e3) ? 2500 : 1e3));
      }
    } finally {
      R.tpolling = false;
    }
  }
  function bindRound() {
    $("#mentorList").addEventListener("click", (e) => {
      const target = e.target;
      const n = target.closest(".mt-section[data-new]");
      if (n) {
        openMulti(n.dataset.new);
        return;
      }
      const r = target.closest(".rt-item");
      if (r) {
        openRound(r.dataset.rid);
        return;
      }
      const t = target.closest(".tp-item");
      if (t) openTopic(t.dataset.tid);
    });
    $("#mentorList").addEventListener("contextmenu", (e) => {
      const target = e.target;
      const r = target.closest(".rt-item");
      const t = target.closest(".tp-item");
      if (!r && !t) return;
      e.preventDefault();
      if (r) {
        showCtx(e.clientX, e.clientY, '<button class="menu-item" data-a="rename">改名…</button><button class="menu-item danger" data-a="del">删除这个圆桌讨论</button>', (m) => {
          $("[data-a=rename]", m).onclick = async () => {
            hideCtx();
            const now = (R.rounds.find((x) => x.id === r.dataset.rid) || {}).title || "";
            const name = (await showPrompt("圆桌讨论改名：", now, { title: "圆桌讨论改名" }) || "").trim();
            if (!name) return;
            try {
              const x = await api("round_rename", { cid: r.dataset.rid, title: name });
              if (R.round && R.round.id === x.chat.id) {
                R.round = x.chat;
                renderMentorHead();
              }
              refreshRounds();
            } catch (err) {
              fail(err);
            }
          };
          $("[data-a=del]", m).onclick = async () => {
            hideCtx();
            if (!await showConfirm("删除这个圆桌讨论？删除后找不回来。", { okText: "删除", danger: true })) return;
            try {
              await api("round_delete", { cid: r.dataset.rid });
              if (R.round && R.round.id === r.dataset.rid) leaveRound();
              refreshRounds();
            } catch (err) {
              fail(err);
            }
          };
        });
        return;
      }
      const tp = R.topics.find((x) => x.id === t.dataset.tid) || {};
      showCtx(e.clientX, e.clientY, `<button class="menu-item" data-a="redo">重新蒸馏…</button>
      ${tp.file ? '<button class="menu-item" data-a="reveal">在资源管理器中显示文件</button>' : ""}
      <button class="menu-item danger" data-a="del">删除记录（不删 Obsidian 里的文件）</button>`, (m) => {
        $("[data-a=redo]", m).onclick = () => {
          hideCtx();
          redoTopic(tp);
        };
        const rv = $("[data-a=reveal]", m);
        if (rv) rv.onclick = () => {
          hideCtx();
          api("reveal", { target: tp.file });
        };
        $("[data-a=del]", m).onclick = async () => {
          hideCtx();
          if (!await showConfirm(`删除「${tp.topic}」这条主题蒸馏的记录？Obsidian 里写好的文件不动。`, { okText: "删除", danger: true })) return;
          try {
            await api("topic_delete", { id: tp.id });
            if (R.topic && R.topic.topic.id === tp.id) leaveRound();
            refreshRounds();
          } catch (err) {
            fail(err);
          }
        };
      });
    });
    $("#rtReply").onclick = () => roundAction("round_reply");
    $("#rtSummary").onclick = () => roundAction("round_summary");
    $("#rtSave").onclick = (e) => {
      e.stopPropagation();
      const c = R.round;
      const rc = e.currentTarget.getBoundingClientRect();
      showCtx(rc.left, rc.bottom + 4, '<div class="menu-label">存进「02、主题蒸馏资料」的哪个主题文件夹</div>' + R.folders.map((f) => `<button class="menu-item" data-f="${esc(f)}">${esc(f)}${c.saved && c.saved.folder === f ? "（更新）" : ""}</button>`).join(""), (m) => {
        $$("[data-f]", m).forEach((b) => b.onclick = async () => {
          hideCtx();
          try {
            const r = await api("round_save", { cid: c.id, folder: b.dataset.f });
            R.round = r.chat;
            renderRoundHead();
            toast(r.updated ? "已更新 Obsidian 里的圆桌记录" : "已收藏到 Obsidian 的主题资料里", { ms: 9e3, action: { label: "打开", run: () => api("reveal", { target: r.uri || r.file }) } });
          } catch (err) {
            fail(err);
          }
        });
      });
    };
    $("#tpOpen").onclick = () => {
      if (R.topic?.topic.file) api("reveal", { target: R.topic.topic.file }).catch(fail);
    };
    $("#tpRedo").onclick = () => {
      if (R.topic) redoTopic(R.topic.topic);
    };
    $("#mentorPrompts").onclick = async () => {
      try {
        const r = await api("prompts");
        $("#prList").innerHTML = r.prompts.map((p, k) => `<details ${k === 0 ? "open" : ""}><summary>${k + 1}、${esc(p.title)}</summary><p class="muted">什么时候用、还附上什么：${esc(p.when)}</p><pre>${esc(p.text)}</pre></details>`).join("");
        $("#dlgPrompts").showModal();
      } catch (e) {
        fail(e);
      }
    };
    $("#mentorMsgs").addEventListener("click", async (e) => {
      if (!R.mode) return;
      const target = e.target;
      const eg = target.closest("[data-reg]");
      if (eg) {
        roundAsk(eg.dataset.reg);
        return;
      }
      const cp = target.closest("[data-rcopy]");
      if (cp && R.round) {
        try {
          await navigator.clipboard.writeText(R.round.messages[+(cp.dataset.rcopy || 0)].content);
          toast("已复制");
        } catch (err) {
          fail(err);
        }
      }
    });
  }

  // src/core/modelCache.ts
  var STORAGE_KEY = "mr-model-cache-v1";
  var GEMINI_PLAN_A = {
    correct: { provider: "gemini", model: "gemini-4-hydrogen", effort: "low" },
    translate: { provider: "gemini", model: "gemini-3.8-flash", effort: "low" },
    summary: { provider: "gemini", model: "gemini-4-carbon", effort: "high" },
    review: { provider: "gemini", model: "gemini-4-carbon", effort: "high" },
    terms: { provider: "gemini", model: "gemini-4-hydrogen", effort: "medium" },
    chat: { provider: "gemini", model: "gemini-4-neon", effort: "high" },
    book: { provider: "gemini", model: "gemini-4-carbon", effort: "high" },
    book_chat: { provider: "gemini", model: "gemini-4-neon", effort: "high" },
    mentor: { provider: "gemini", model: "gemini-4-neon", effort: "high" },
    distill: { provider: "gemini", model: "gemini-4-carbon", effort: "high" }
  };
  var BUILTIN_MODELS = {
    gemini: [
      { id: "gemini-4-carbon", name: "Gemini 4 Carbon", tag: "旗舰深度" },
      { id: "gemini-4-neon", name: "Gemini 4 Neon", tag: "均衡主力" },
      { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", tag: "高速高性价比" },
      { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", tag: "极速翻译" },
      { id: "gemini-flash-latest", name: "Gemini Flash Latest", tag: "官方别名" },
      { id: "gemini-pro-latest", name: "Gemini Pro Latest", tag: "官方别名" },
      { id: "gemini-flash-lite-latest", name: "Gemini Flash Lite Latest", tag: "轻量别名" }
    ],
    claude: [
      { id: "claude-opus-5-5", name: "Claude Opus 5.5", tag: "最强深度" },
      { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", tag: "均衡推荐" },
      { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", tag: "快速经济" }
    ],
    deepseek: [
      { id: "deepseek-flash", name: "DeepSeek Flash", tag: "快速" },
      { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", tag: "深度" }
    ],
    openai: [
      { id: "gpt-5-mini", name: "GPT-5 Mini", tag: "快速" },
      { id: "gpt-6.1-terra", name: "GPT-6.1 Terra", tag: "推荐" }
    ]
  };
  var ASR_BUILTIN_MODELS = {
    siliconflow_asr: [
      { id: "Qwen/Qwen3-ASR-1.7B", name: "Qwen3-ASR-1.7B", tag: "推荐" },
      { id: "FunAudioLLM/SenseVoiceSmall", name: "SenseVoiceSmall", tag: "多语" },
      { id: "XingChenAGI/XingChenASR-V3.2", name: "XingChenASR-V3.2", tag: "中文" }
    ],
    openai_asr: [
      { id: "whisper-1", name: "Whisper-1", tag: "带逐句时间戳" },
      { id: "gpt-4o-transcribe", name: "GPT-4o Transcribe", tag: "高精度" },
      { id: "gpt-4o-mini-transcribe", name: "GPT-4o Mini Transcribe", tag: "轻量" }
    ]
  };
  function readAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  function writeAll(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
    }
  }
  function getCachedModels(provider) {
    const all = readAll();
    const entry = all[provider];
    const cached = Array.isArray(entry?.models) ? entry.models : [];
    const builtins = BUILTIN_MODELS[provider] || ASR_BUILTIN_MODELS[provider] || [];
    if (!cached.length) return builtins.slice();
    const seen = new Set(cached.map((m) => m.id));
    const merged = cached.slice();
    for (const b of builtins) {
      if (!seen.has(b.id)) merged.push(b);
    }
    return merged;
  }
  function setCachedModels(provider, models) {
    if (!provider || !Array.isArray(models)) return;
    const all = readAll();
    all[provider] = {
      models: models.map((m) => ({ id: String(m.id || ""), name: m.name ? String(m.name) : void 0, tag: m.tag ? String(m.tag) : void 0 })).filter((m) => m.id),
      updatedAt: Date.now()
    };
    writeAll(all);
  }
  function geminiSupportsXHigh(model) {
    const m = (model || "").trim().toLowerCase();
    return m.includes("gemini-4-neon") || m.includes("gemini-4-hydrogen");
  }
  var GEMINI_NON_CHAT_RE = /(?:^|[-_])(tts|image|audio|embedding|robotics|computer-use|live|veo|imagen|learnlm|aqa|deep-research)(?:$|[-_])/i;
  function geminiSupportsThinking(model) {
    const m = (model || "").trim().toLowerCase().replace(/^models\//, "");
    if (!m) return true;
    if (GEMINI_NON_CHAT_RE.test(m)) return false;
    return m.startsWith("gemini-4-") || m.startsWith("gemini-4.") || m.startsWith("gemini-3.") || m.startsWith("gemini-3-") || m === "gemini-pro-latest" || m === "gemini-flash-latest" || m === "gemini-flash-lite-latest";
  }

  // src/components/combobox.ts
  var registry = /* @__PURE__ */ new WeakMap();
  var activePop = null;
  var activeOwner = null;
  var activeDialog = null;
  function onDialogClose() {
    closeActivePop();
  }
  function closeActivePop() {
    if (activeDialog) {
      activeDialog.removeEventListener("close", onDialogClose);
      activeDialog = null;
    }
    if (activePop) {
      activePop.remove();
      activePop = null;
    }
    if (activeOwner) {
      activeOwner.setOpenState(false);
      activeOwner = null;
    }
  }
  function closeActiveCombobox() {
    closeActivePop();
  }
  function refreshComboboxProvider(provider) {
    if (activeOwner && activeOwner.providerId() === provider) {
      activeOwner.refreshOpenList();
    }
  }
  document.addEventListener("pointerdown", (e) => {
    if (!activePop || !activeOwner) return;
    const target = e.target;
    if (activePop.contains(target) || activeOwner.wrap.contains(target)) return;
    closeActivePop();
  });
  document.addEventListener("scroll", (e) => {
    if (!activePop) return;
    const target = e.target;
    if (target && activePop.contains(target)) return;
    closeActivePop();
  }, true);
  window.addEventListener("resize", closeActivePop);
  var ModelCombobox = class {
    input;
    wrap;
    toggleBtn;
    getProvider;
    onSelect;
    onChange;
    userTyping = false;
    picking = false;
    highlightIdx = -1;
    visibleItems = [];
    constructor(input, opts) {
      this.input = input;
      this.getProvider = typeof opts.provider === "function" ? opts.provider : () => opts.provider;
      this.onSelect = opts.onSelect;
      this.onChange = opts.onChange;
      const oldList = input.getAttribute("list");
      if (oldList) {
        input.removeAttribute("list");
        const dl = document.getElementById(oldList);
        if (dl && dl.tagName === "DATALIST") dl.remove();
      }
      input.setAttribute("autocomplete", "off");
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-expanded", "false");
      const wrap = document.createElement("div");
      wrap.className = "cb-wrap";
      if (input.parentElement) {
        input.parentElement.insertBefore(wrap, input);
      }
      wrap.appendChild(input);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cb-toggle";
      btn.tabIndex = -1;
      btn.title = "展开全部模型";
      btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
      wrap.appendChild(btn);
      this.wrap = wrap;
      this.toggleBtn = btn;
      registry.set(input, this);
      this.bind();
    }
    providerId() {
      return this.getProvider();
    }
    refreshOpenList() {
      if (activeOwner === this) this.renderList(this.userTyping);
    }
    setOpenState(open) {
      this.wrap.classList.toggle("open", open);
      this.input.setAttribute("aria-expanded", open ? "true" : "false");
    }
    setModels(models) {
      const prov = this.getProvider();
      if (prov) setCachedModels(prov, models);
      if (activeOwner === this) this.renderList(false);
    }
    open(filterByValue = false) {
      if (activeOwner && activeOwner !== this) closeActivePop();
      this.userTyping = filterByValue;
      activeOwner = this;
      this.setOpenState(true);
      this.renderList(filterByValue);
    }
    renderList(applyFilter) {
      const prov = this.getProvider();
      const all = getCachedModels(prov);
      const q = applyFilter ? this.input.value.trim().toLowerCase() : "";
      const items = q ? all.filter(
        (m) => m.id.toLowerCase().includes(q) || (m.name || "").toLowerCase().includes(q) || (m.tag || "").toLowerCase().includes(q)
      ) : all;
      this.visibleItems = items;
      if (!activePop) {
        activePop = document.createElement("div");
        activePop.className = "cb-dropdown";
        activePop.setAttribute("role", "listbox");
        const parentDlg = this.input.closest("dialog[open]");
        if (parentDlg) {
          activeDialog = parentDlg;
          activeDialog.addEventListener("close", onDialogClose);
          parentDlg.appendChild(activePop);
        } else {
          document.body.appendChild(activePop);
        }
      }
      const cur = this.input.value.trim();
      const selectedIdx2 = items.findIndex((m) => m.id === cur);
      this.highlightIdx = selectedIdx2 >= 0 ? selectedIdx2 : items.length ? 0 : -1;
      if (!items.length) {
        activePop.innerHTML = `<div class="cb-empty">${q ? `没有匹配「${esc(q)}」的模型（可直接回车使用自定义模型 ID）` : "暂无缓存模型，点右侧「获取模型列表」或直接输入模型 ID"}</div>`;
      } else {
        activePop.innerHTML = items.map((m, idx) => {
          const isSel = m.id === cur;
          const isHi = idx === this.highlightIdx;
          return `<button type="button" class="cb-opt${isSel ? " selected" : ""}${isHi ? " hi" : ""}" data-cb-idx="${idx}" role="option" aria-selected="${isSel}">
          <span class="cb-id">${esc(m.id)}</span>
          ${m.name && m.name !== m.id ? `<span class="cb-name">${esc(m.name)}</span>` : ""}
          ${m.tag ? `<span class="cb-tag">${esc(m.tag)}</span>` : ""}
        </button>`;
        }).join("");
      }
      const r = this.wrap.getBoundingClientRect();
      const spaceBelow = window.innerHeight - r.bottom - 12;
      const spaceAbove = r.top - 12;
      const placeAbove = spaceBelow < 200 && spaceAbove > spaceBelow;
      const maxH = Math.max(140, Math.min(320, placeAbove ? spaceAbove : spaceBelow));
      activePop.style.width = Math.max(r.width, 260) + "px";
      activePop.style.maxHeight = maxH + "px";
      activePop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 260) - 8)) + "px";
      if (placeAbove) {
        activePop.style.top = "auto";
        activePop.style.bottom = window.innerHeight - r.top + 4 + "px";
      } else {
        activePop.style.bottom = "auto";
        activePop.style.top = r.bottom + 4 + "px";
      }
      activePop.querySelectorAll(".cb-opt").forEach((btn) => {
        btn.onpointerdown = (e) => {
          e.preventDefault();
          const idx = +(btn.dataset.cbIdx || -1);
          const item = this.visibleItems[idx];
          if (item) this.pick(item.id);
        };
      });
      const activeOpt = activePop.querySelector(".cb-opt.selected, .cb-opt.hi");
      if (activeOpt) activeOpt.scrollIntoView({ block: "nearest" });
    }
    pick(id) {
      this.picking = true;
      try {
        this.input.value = id;
        closeActivePop();
        this.input.dispatchEvent(new Event("input", { bubbles: true }));
        this.input.dispatchEvent(new Event("change", { bubbles: true }));
        if (this.onSelect) this.onSelect(id);
        if (this.onChange) this.onChange(id);
      } finally {
        this.picking = false;
      }
    }
    moveHighlight(delta) {
      if (!activePop || !this.visibleItems.length) return;
      const n = this.visibleItems.length;
      this.highlightIdx = (this.highlightIdx + delta + n) % n;
      const opts = activePop.querySelectorAll(".cb-opt");
      opts.forEach((el, i) => el.classList.toggle("hi", i === this.highlightIdx));
      const cur = opts[this.highlightIdx];
      if (cur) cur.scrollIntoView({ block: "nearest" });
    }
    bind() {
      this.input.addEventListener("pointerdown", () => {
        this.open(false);
      });
      this.input.addEventListener("click", () => {
        if (activeOwner !== this) this.open(false);
      });
      this.input.addEventListener("focus", () => {
        if (activeOwner !== this) this.open(false);
      });
      this.toggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeOwner === this) closeActivePop();
        else {
          this.input.focus();
          this.open(false);
        }
      });
      this.input.addEventListener("input", () => {
        if (this.picking) return;
        if (this.onChange) this.onChange(this.input.value.trim());
        if (activeOwner === this) {
          this.userTyping = true;
          this.renderList(true);
        }
      });
      this.input.addEventListener("blur", (e) => {
        if (activeOwner !== this) return;
        const rel = e.relatedTarget;
        if (rel && (activePop && activePop.contains(rel) || this.wrap.contains(rel))) return;
        setTimeout(() => {
          if (activeOwner !== this) return;
          const ae = document.activeElement;
          if (ae && (activePop && activePop.contains(ae) || this.wrap.contains(ae))) return;
          closeActivePop();
        }, 0);
      });
      this.input.addEventListener("keydown", (e) => {
        if (e.key === "Tab") {
          if (activeOwner === this) closeActivePop();
          return;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (activeOwner !== this) this.open(false);
          else this.moveHighlight(1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (activeOwner !== this) this.open(false);
          else this.moveHighlight(-1);
        } else if (e.key === "Enter") {
          if (activeOwner === this && this.highlightIdx >= 0 && this.visibleItems[this.highlightIdx]) {
            e.preventDefault();
            e.stopPropagation();
            this.pick(this.visibleItems[this.highlightIdx].id);
          }
        } else if (e.key === "Escape") {
          if (activeOwner === this) {
            e.preventDefault();
            e.stopPropagation();
            closeActivePop();
          }
        }
      });
    }
  };
  function attachCombobox(input, opts) {
    const existing = registry.get(input);
    if (existing) return existing;
    return new ModelCombobox(input, opts);
  }
  function getCombobox(input) {
    return input ? registry.get(input) : void 0;
  }

  // src/modules/settings.ts
  var bridge10 = null;
  var editingTeacher = null;
  var chatgptPoll = null;
  var codexPoll = null;
  var EFFORT_NAMES = {
    "": "默认",
    none: "不思考",
    low: "低",
    medium: "中",
    high: "高",
    xhigh: "很高",
    max: "最高"
  };
  var getPath = (obj, path) => path.split(".").reduce((o, k) => o == null ? void 0 : o[k], obj);
  function setPath(obj, path, val) {
    const ks = path.split(".");
    let o = obj;
    ks.slice(0, -1).forEach((k) => {
      o[k] = o[k] || {};
      o = o[k];
    });
    o[ks[ks.length - 1]] = val;
  }
  var teacherById = (id) => S.teachers.find((t) => t.id === id);
  function teacherOptions(cur, none = "不指定") {
    return `<option value="">${none}</option>` + S.teachers.map((t) => `<option value="${t.id}" ${t.id === cur ? "selected" : ""}>${esc(t.name)}</option>`).join("");
  }
  function renderTeacherSelect() {
    const chip = $("#teacherChip");
    const sel = $("#teacherSelect");
    if (!chip || !sel) return;
    if (!S.doc || S.mode === "book") {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    sel.innerHTML = teacherOptions(S.doc.teacher || "", "未指定老师 / 术语表") + '<option value="__manage">管理老师和术语表…</option>';
  }
  function providerReady(name) {
    const p = S.settings.providers[name] || {};
    return !!p.has_key && !!p.chat_model;
  }
  function fillProviderSelects() {
    $$(".provider-select").forEach((sel) => {
      const cur = getPath(S.settings, sel.dataset.k);
      sel.innerHTML = S.chatProviders.map((p) => `<option value="${p}" ${p === cur ? "selected" : ""}>${esc(S.providerNames[p])}${providerReady(p) ? "　· " + esc(S.settings.providers[p].chat_model) : "　（未设置）"}</option>`).join("");
    });
  }
  function markNav() {
    const P = S.settings.providers;
    const ready = {
      codex: P.codex.has_key || (P.chatgpt || {}).has_key,
      claude: P.claude.has_key,
      gemini: P.gemini.has_key,
      deepseek: P.deepseek.has_key,
      ark: P.ark.has_key,
      siliconflow: P.siliconflow.has_key,
      openai: P.openai.has_key,
      doubao: P.doubao.has_key,
      teachers: S.teachers.length > 0
    };
    $$("#settingsNav button").forEach((b) => {
      b.querySelector(".state")?.remove();
      const sec = b.dataset.sec;
      if (ready[sec]) b.insertAdjacentHTML("beforeend", `<span class="state">${sec === "teachers" ? S.teachers.length : "✓"}</span>`);
    });
  }
  function showSection(sec) {
    $$("#settingsNav button").forEach((b) => b.classList.toggle("active", b.dataset.sec === sec));
    $$("#settingsBody section").forEach((el) => {
      el.hidden = el.dataset.sec !== sec;
    });
  }
  async function refreshSettingsOnly() {
    const prev = S.settings;
    const d = await api("settings");
    S.settings = d.settings;
    keepLayout(prev);
    S.doubaoModels = d.doubao_models || {};
    S.doubaoOrder = d.doubao_order || [];
    S.chatProviders = d.chat_providers;
    S.providerNames = d.provider_names;
    S.teachers = d.teachers;
    S.defaultTemplate = d.default_template;
    S.aiTasks = d.ai_tasks || [];
    S.efforts = d.efforts || [""];
    S.effortProviders = d.effort_providers || [];
    S.geminiPlanA = d.gemini_plan_a || GEMINI_PLAN_A;
  }
  async function loadSettings() {
    await refreshSettingsOnly();
    applyLook();
    applyLayout();
    renderTeacherSelect();
  }
  function initProviderComboboxes() {
    const dlg = $("#dlgSettings");
    if (!dlg) return;
    const map = [
      ["providers.siliconflow.asr_model", "siliconflow_asr"],
      ["providers.siliconflow.chat_model", "siliconflow"],
      ["providers.openai.asr_model", "openai_asr"],
      ["providers.openai.chat_model", "openai"],
      ["providers.chatgpt.chat_model", "chatgpt"],
      ["providers.codex.chat_model", "codex"],
      ["providers.claude.chat_model", "claude"],
      ["providers.gemini.chat_model", "gemini"],
      ["providers.deepseek.chat_model", "deepseek"],
      ["providers.ark.chat_model", "ark"]
    ];
    for (const [k, prov] of map) {
      const input = $(`[data-k="${k}"]`, dlg);
      if (input) attachCombobox(input, { provider: prov });
    }
  }
  function openSettings(section) {
    const dlg = $("#dlgSettings");
    const s = S.settings;
    dlg._draft = { theme: s.theme, accent: s.accent };
    renderThemePickers(s.theme || "dark", s.accent || "#e8b04a");
    fillProviderSelects();
    $$("[data-k]", dlg).forEach((el) => {
      if (el.classList.contains("provider-select")) return;
      const v = getPath(s, el.dataset.k);
      if (el.type === "checkbox") el.checked = !!v;
      else if (el.hasAttribute("data-secret")) {
        if (el.dataset.ph0 === void 0) el.dataset.ph0 = el.placeholder;
        el.value = "";
        delete el.dataset.cleared;
        el.placeholder = v ? `已保存（${v}），留空表示不修改` : el.dataset.ph0;
      } else el.value = v ?? "";
    });
    initProviderComboboxes();
    $("#summaryTemplate").value = s.summary_template || S.defaultTemplate;
    const p = s.providers.doubao;
    $$("input[name=dbAuth]").forEach((r) => {
      r.checked = r.value === (p.app_id && !p.key ? "old" : "new");
    });
    refreshDoubaoFields();
    renderDoubaoAccounts();
    renderCodexBox();
    $("#codexPaste").hidden = true;
    renderChatgptBox();
    $("#chatgptPaste").hidden = true;
    renderAiTasks();
    renderLocalAsr();
    renderTeacherList(S.teachers[0] && S.teachers[0].id);
    $$(".test-result", dlg).forEach((el) => {
      el.textContent = "";
      el.className = "test-result";
    });
    markNav();
    showSection(section || "look");
    api("about").then((a) => {
      $("#aboutVersion").textContent = a.version || "开发版";
      $("#aboutLog").textContent = a.log_dir;
      $("#aboutData").textContent = a.data_dir;
      $("#aboutCache").textContent = a.cache_dir;
      $("#aboutCacheSize").textContent = mb(a.cache);
      $("#aboutRoot").textContent = a.storage_root + (a.storage_custom ? "" : "（软件所在文件夹）");
      $("#btnStorageReset").disabled = !a.storage_custom;
    }).catch(() => {
    });
    dlg.showModal();
  }
  function refreshDoubaoFields() {
    const auth = $("input[name=dbAuth]:checked")?.value || "new";
    $$("[data-auth]").forEach((el) => {
      el.hidden = el.dataset.auth !== auth;
    });
  }
  function doubaoAccountName(id) {
    const p = S.settings.providers.doubao;
    if (id === "main") return p.name || "账号 1";
    const k = (p.more_keys || []).findIndex((a) => a.id === id);
    return k < 0 ? "（已删除的账号）" : p.more_keys[k].name || `账号 ${k + 2}`;
  }
  function dbAccts() {
    const p = S.settings.providers.doubao;
    const list2 = [];
    if (p.has_key) list2.push({ id: "main", name: p.name || "账号 1" });
    (p.more_keys || []).forEach((a, i) => {
      if (a.has_key || a.key) list2.push({ id: a.id, name: a.name || `账号 ${i + 2}` });
    });
    return list2;
  }
  var dbAcctNow = () => S.settings.providers.doubao.pick_account || "auto";
  function fillDbPickers(modelSel, acctSel) {
    const p = S.settings.providers.doubao;
    const def2 = p.pick && S.doubaoModels[p.pick] ? S.doubaoModels[p.pick].short : "自动换模型";
    modelSel.innerHTML = `<option value="auto">按设置（${esc(def2)}）</option>` + Object.keys(S.doubaoModels).map((k) => `<option value="${k}">${esc(S.doubaoModels[k].name)}</option>`).join("");
    const accts = dbAccts();
    const field = acctSel.closest(".field");
    if (field) field.hidden = accts.length <= 1;
    acctSel.innerHTML = `<option value="auto">按设置（${dbAcctNow() === "auto" ? "自动换账号" : esc(doubaoAccountName(dbAcctNow()))}）</option>` + accts.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("");
  }
  function dbRowHTML(a, n) {
    return `<div class="key-row db-acct" data-id="${esc(a.id || "")}">
    <input class="db-name" value="${esc(a.name || "")}" placeholder="账号 ${n}">
    <input class="db-key" value="" placeholder="${a.key ? `已保存（${esc(a.key)}），留空表示不修改` : "这个账号的 API Key"}">
    <button class="btn small" data-db-del title="删掉这个账号">删除</button></div>`;
  }
  function renderDoubaoAccounts() {
    const p = S.settings.providers.doubao;
    const pick = p.pick || "";
    $("#doubaoOrder").innerHTML = `<div class="label strong">生成字幕用哪种模型</div>
    <label class="check"><input type="radio" name="dbPick" value="" ${pick ? "" : "checked"}> <b>自动</b>：按下面的顺序用，额度用完换下一个</label>
    <ol>${Object.keys(S.doubaoModels).map((k) => `<li><label class="check"><input type="radio" name="dbPick" value="${k}" ${pick === k ? "checked" : ""}> 只用 <b>${esc(S.doubaoModels[k].name)}</b>：${esc(S.doubaoModels[k].note)}</label></li>`).join("")}</ol>
    ${dbAccts().length > 1 ? `<div class="label strong">用哪个账号</div>
    <label class="check"><input type="radio" name="dbAcct" value="" ${dbAcctNow() === "auto" ? "checked" : ""}> <b>自动</b>：从${esc(dbAccts()[0].name)}开始，额度用完换下一个</label>
    ${dbAccts().map((a) => `<label class="check"><input type="radio" name="dbAcct" value="${esc(a.id)}" ${dbAcctNow() === a.id ? "checked" : ""}> 只用 <b>${esc(a.name)}</b></label>`).join("")}` : ""}`;
    $("#dbMore").innerHTML = (p.more_keys || []).map((a, i) => dbRowHTML(a, i + 2)).join("");
    const spent = Object.entries(p.spent || {});
    $("#dbSpent").innerHTML = spent.length ? `<div class="label strong">额度用完了的</div>${spent.map(([k, day]) => {
      const [id, m] = k.split("|");
      return `<div class="db-spent"><span>${esc(doubaoAccountName(id))} · ${esc((S.doubaoModels[m] || {}).short || m)}：${esc(day)} 用完</span>
      <button class="btn small" data-db-revive="${esc(k)}">重新启用</button></div>`;
    }).join("")}` : "";
  }
  async function reviveDoubao(key) {
    const spent = Object.assign({}, S.settings.providers.doubao.spent || {});
    delete spent[key];
    try {
      const r = await api("settings", { settings: { providers: { doubao: { spent } } } });
      S.settings.providers.doubao.spent = r.settings.providers.doubao.spent;
      renderDoubaoAccounts();
      toast("已重新启用，下次识别会先试它");
    } catch (e) {
      fail(e);
    }
  }
  function collectSettings() {
    const dlg = $("#dlgSettings");
    const patch = { theme: dlg._draft.theme, accent: dlg._draft.accent };
    $$("[data-k]", dlg).forEach((el) => {
      let v;
      if (el.type === "checkbox") v = el.checked;
      else if (el.type === "number") v = Number(el.value) || 0;
      else v = el.value.trim();
      if (el.hasAttribute("data-secret")) {
        if (el.dataset.cleared) v = null;
        else if (!v) return;
      }
      setPath(patch, el.dataset.k, v);
    });
    if (patch.summary_template && patch.summary_template.trim() === S.defaultTemplate.trim()) patch.summary_template = "";
    if ($("input[name=dbAuth]:checked")?.value === "old") setPath(patch, "providers.doubao.key", null);
    const dbPick = $("input[name=dbPick]:checked");
    if (dbPick) setPath(patch, "providers.doubao.pick", dbPick.value);
    const dbAcct = $("input[name=dbAcct]:checked");
    if (dbAcct) setPath(patch, "providers.doubao.pick_account", dbAcct.value);
    setPath(patch, "providers.doubao.more_keys", $$("#dbMore .db-acct").map((r) => ({
      id: r.dataset.id,
      name: $(".db-name", r).value.trim(),
      key: $(".db-key", r).value.trim()
    })).filter((a) => a.id || a.key));
    const tasks = {};
    $$("#aiTaskTable .ai-task[data-task]").forEach((r) => {
      tasks[r.dataset.task] = {
        provider: $(".at-prov", r).value,
        model: $(".at-model", r).value.trim(),
        effort: $(".at-effort", r).value
      };
    });
    if (Object.keys(tasks).length) {
      patch.ai_tasks = tasks;
      for (const [slot, task] of [["chat", "summary"], ["correct", "correct"], ["translate", "translate"]]) {
        if (tasks[task] && tasks[task].provider) patch[slot] = tasks[task].provider;
      }
    }
    return patch;
  }
  async function saveSettings(close = true) {
    if (teacherFormDirty() && !await saveTeacher()) return false;
    try {
      const prev = S.settings;
      const r = await api("settings", { settings: collectSettings() });
      S.settings = r.settings;
      keepLayout(prev);
      applyLook();
      applyLayout();
      bridge10?.renderLibrary();
      markNav();
      if (close) $("#dlgSettings").close();
      if (close) toast("设置已保存");
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }
  function currentProviderDefaultModel(prov) {
    const formVal = $(`#dlgSettings [data-k="providers.${prov}.chat_model"]`)?.value.trim();
    return formVal || (S.settings.providers?.[prov]?.chat_model || "");
  }
  function updateEffortOptionsForRow(row) {
    const prov = $(".at-prov", row).value;
    const model = $(".at-model", row).value.trim();
    const eff = $(".at-effort", row);
    const canEffort = (S.effortProviders || []).includes(prov);
    eff.disabled = !canEffort;
    if (!canEffort) {
      eff.value = "";
      eff.title = "这个服务不能设思考强度，按它自己的默认";
      return;
    }
    const isGemini = prov === "gemini";
    const effectiveModel = model || currentProviderDefaultModel(prov);
    const supThink = !isGemini || geminiSupportsThinking(effectiveModel);
    const supXHigh = !isGemini || geminiSupportsXHigh(effectiveModel);
    $$("option", eff).forEach((opt) => {
      const base = EFFORT_NAMES[opt.value] || opt.value;
      if (isGemini && !supThink && opt.value) {
        opt.textContent = `${base}（此旧模型不发送）`;
      } else if (isGemini && !supXHigh && (opt.value === "xhigh" || opt.value === "max")) {
        opt.textContent = `${base}（自动按高）`;
      } else {
        opt.textContent = base;
      }
    });
    if (isGemini) {
      eff.title = !supThink ? "当前选择的旧版 Gemini 模型不支持 thinkingLevel，将自动忽略思考强度" : supXHigh ? "Gemini 4 Neon / Hydrogen 支持 低 / 中 / 高 / 极高（max 映射为 xhigh）" : "此 Gemini 模型最高支持到「高」，选「很高/最高」时自动按「高」发送";
    } else {
      eff.title = "思考越多越费额度，不一定更准";
    }
  }
  function renderAiTasks() {
    closeActiveCombobox();
    const s = S.settings;
    const table = $("#aiTaskTable");
    table.innerHTML = `<div class="ai-task head"><span>工作</span><span>服务</span><span>模型（留空 = 用服务的默认模型）</span><span>思考强度</span></div>` + S.aiTasks.map((t) => {
      const own = (s.ai_tasks || {})[t.id] || {};
      const prov = own.provider || s[t.slot] || "";
      return `<div class="ai-task" data-task="${t.id}"><span class="at-name">${esc(t.name)}</span>
        <select class="at-prov">${S.chatProviders.map((p) => `<option value="${p}" ${p === prov ? "selected" : ""}>${esc(S.providerNames[p])}${(s.providers[p] || {}).has_key ? "" : "（未设置）"}</option>`).join("")}</select>
        <span class="key-row"><input class="at-model" value="${esc(own.model || "")}"><button class="btn small at-list" title="向这个服务取模型列表">列表</button></span>
        <select class="at-effort">${S.efforts.map((e) => `<option value="${e}" ${e === (own.effort || "") ? "selected" : ""}>${EFFORT_NAMES[e] || e}</option>`).join("")}</select></div>`;
    }).join("");
    $$("#aiTaskTable .ai-task[data-task]").forEach((r) => {
      const modelInput = $(".at-model", r);
      const provSel = $(".at-prov", r);
      const effSel = $(".at-effort", r);
      const cb = attachCombobox(modelInput, {
        provider: () => provSel.value,
        onChange: () => updateEffortOptionsForRow(r)
      });
      const sync = () => {
        const p = provSel.value;
        const defModel = currentProviderDefaultModel(p);
        modelInput.placeholder = defModel ? `默认：${defModel}` : "这个服务还没选默认模型";
        updateEffortOptionsForRow(r);
        if (effSel.disabled) effSel.value = "";
      };
      sync();
      provSel.onchange = () => {
        modelInput.value = "";
        sync();
      };
      $(".at-list", r).onclick = async () => {
        const p = provSel.value;
        try {
          const { models } = await api("models", { provider: p });
          cb.setModels(models);
          refreshComboboxProvider(p);
          toast(`取到 ${models.length} 个模型，已缓存到本地`);
          modelInput.focus();
          cb.open(false);
        } catch (e) {
          fail(e);
        }
      };
    });
  }
  async function applyGeminiPlanA() {
    const gemKeyEl = $('[data-k="providers.gemini.key"]');
    const savedGemKey = !!S.settings?.providers?.gemini?.has_key && gemKeyEl?.dataset.cleared !== "1";
    const typedGemKey = !!gemKeyEl?.value.trim();
    const hasGeminiKey = savedGemKey || typedGemKey;
    const msg = (hasGeminiKey ? "" : "提示：当前尚未填写 Gemini API Key（可先套用配置，稍后去左侧「AI 服务 → Gemini」填写 Key）。\n\n") + "确认将「每项 AI 工作」全部 10 项切换为 2026-12 Gemini 推荐方案 A？\n• AI 校对 / 找新术语：gemini-4-hydrogen（低 / 中思考）\n• 翻译：gemini-3.8-flash（低思考）\n• 课程重点 / 查漏 / 书籍整理 / 蒸馏：gemini-4-carbon（高思考）\n• 课程对话 / 书对话 / 老师圆桌：gemini-4-neon（高思考）\n\n套用后仅填入表单，点击下方「保存设置」才正式生效。";
    const ok = await showConfirm(msg, { title: "一键套用 Gemini 推荐方案", okText: "确认套用" });
    if (!ok) return;
    const defGeminiModel = currentProviderDefaultModel("gemini");
    const plan = S.geminiPlanA && Object.keys(S.geminiPlanA).length ? S.geminiPlanA : GEMINI_PLAN_A;
    $$("#aiTaskTable .ai-task[data-task]").forEach((r) => {
      const id = r.dataset.task;
      const spec = plan[id];
      if (!spec) return;
      const provSel = $(".at-prov", r);
      const modelInput = $(".at-model", r);
      const effSel = $(".at-effort", r);
      provSel.value = spec.provider;
      modelInput.value = spec.model;
      modelInput.placeholder = defGeminiModel ? `默认：${defGeminiModel}` : "这个服务还没选默认模型";
      updateEffortOptionsForRow(r);
      effSel.value = spec.effort;
    });
    toast("已填入 Gemini 推荐方案 A，点右下角「保存设置」生效", { ms: 6e3 });
  }
  function renderChatgptBox() {
    const acc = (S.settings.providers.chatgpt || {}).account;
    $("#chatgptBox").innerHTML = acc ? `<div class="who">✓ 已登录：<b>${esc(acc.email || "ChatGPT 账号")}</b>${acc.plan ? `（${esc(acc.plan)}）` : ""}</div><button class="btn small" id="chatgptLogout">退出登录</button>` : `<div class="who muted">还没有登录</div><button class="btn small primary" id="chatgptLogin">用 ChatGPT 账号登录</button>`;
    const lo = $("#chatgptLogout");
    const li = $("#chatgptLogin");
    if (lo) lo.onclick = async () => {
      await api("chatgpt_logout");
      await refreshSettingsOnly();
      renderChatgptBox();
      renderAiTasks();
      toast("已退出官方登录");
    };
    if (li) li.onclick = chatgptLogin;
  }
  async function chatgptLogin() {
    try {
      await api("chatgpt_login");
      $("#chatgptPaste").hidden = false;
      $("#chatgptUrl").value = "";
      clearInterval(chatgptPoll);
      const t0 = Date.now();
      chatgptPoll = setInterval(async () => {
        if (!$("#dlgSettings").open || Date.now() - t0 > 6e5) {
          clearInterval(chatgptPoll);
          return;
        }
        try {
          const r = await api("chatgpt_finish", {});
          if (r.status === "done") chatgptDone(r);
        } catch (e) {
          clearInterval(chatgptPoll);
          fail(e);
        }
      }, 2e3);
    } catch (e) {
      fail(e);
    }
  }
  async function chatgptDone(r) {
    clearInterval(chatgptPoll);
    $("#chatgptPaste").hidden = true;
    await refreshSettingsOnly();
    renderChatgptBox();
    renderAiTasks();
    toast(`ChatGPT 官方登录成功：${r.email || ""}` + (r.switched ? `，${r.switched} 项工作已经换成官方登录` : ""));
    const input = $('[data-k="providers.chatgpt.chat_model"]');
    if (input && !input.value) {
      try {
        const { models } = await api("models", { provider: "chatgpt" });
        setCachedModels("chatgpt", models);
        if (models[0]) {
          input.value = models[0].id;
          await saveSettings(false);
          toast("已选择默认模型 " + models[0].id);
        }
      } catch (e) {
        fail(e);
      }
    }
  }
  function renderCodexBox() {
    const acc = (S.settings.providers.codex || {}).account;
    $("#codexBox").innerHTML = acc ? `<div class="who">✓ 已登录：<b>${esc(acc.email || "ChatGPT 账号")}</b>${acc.plan ? `（${esc(acc.plan)}）` : ""}</div><button class="btn small" id="codexLogout">退出登录</button>` : `<div class="who muted">还没有登录</div><button class="btn small" id="codexLogin">用 ChatGPT 账号登录</button>`;
    const lo = $("#codexLogout");
    const li = $("#codexLogin");
    if (lo) lo.onclick = async () => {
      await api("codex_logout");
      await refreshSettingsOnly();
      renderCodexBox();
      renderAiTasks();
      toast("已退出登录");
    };
    if (li) li.onclick = codexLogin;
  }
  async function codexLogin() {
    try {
      await api("codex_login");
      $("#codexPaste").hidden = false;
      $("#codexUrl").value = "";
      clearInterval(codexPoll);
      const t0 = Date.now();
      codexPoll = setInterval(async () => {
        if (!$("#dlgSettings").open || Date.now() - t0 > 6e5) {
          clearInterval(codexPoll);
          return;
        }
        try {
          const r = await api("codex_finish", {});
          if (r.status === "done") codexDone(r);
        } catch (e) {
          clearInterval(codexPoll);
          fail(e);
        }
      }, 2e3);
    } catch (e) {
      fail(e);
    }
  }
  async function codexDone(r) {
    clearInterval(codexPoll);
    $("#codexPaste").hidden = true;
    await refreshSettingsOnly();
    renderCodexBox();
    renderAiTasks();
    toast("ChatGPT 账号登录成功：" + (r.email || ""));
  }
  async function renderLocalAsr() {
    const box = $("#localAsrBox");
    if (!box) return;
    try {
      const st = await api("local_asr_status");
      if (st.ready) {
        box.innerHTML = `<div class="who">✓ 模型已就绪：${st.where === "kuaichuan" ? "用的是猛人快传下好的那份（不重复下载）" : `已下载（${mb(st.own_size)}）`}
        <div class="hint">${esc(st.path)}</div><div class="hint" id="localAsrMsg"></div></div>
        <button class="btn small" id="localAsrTest" title="用一段 2 秒的测试音真识别一次">测试本机识别</button>
        ${st.where === "own" ? '<button class="btn small" id="localAsrDel">删除模型</button>' : ""}`;
        $("#localAsrTest").onclick = async (e) => {
          const b = e.target;
          b.disabled = true;
          b.textContent = "测试中…";
          try {
            const r = await api("local_asr_test");
            $("#localAsrMsg").textContent = `✓ 本机识别能用（识别 2 秒测试音用了 ${r.seconds} 秒）`;
          } catch (err) {
            $("#localAsrMsg").textContent = "✗ " + (err.message || err);
          }
          b.disabled = false;
          b.textContent = "测试本机识别";
        };
        const delBtn = $("#localAsrDel");
        if (delBtn) delBtn.onclick = async () => {
          if (!await showConfirm("删除本机识别模型？以后要用时再下载就行。", { okText: "删除", danger: true })) return;
          await api("local_asr_delete");
          renderLocalAsr();
          toast("已删除本机识别模型");
        };
      } else {
        box.innerHTML = `<div class="who muted">还没有模型（约 ${st.download_mb} MB，只下一次）</div><button class="btn small primary" id="localAsrDl">现在下载</button>`;
        $("#localAsrDl").onclick = async (e) => {
          const b = e.target;
          b.disabled = true;
          b.textContent = "下载中…";
          try {
            const { job } = await api("local_asr_download");
            for (; ; ) {
              const j = (await api("job", { id: job })).job;
              b.textContent = j.message || "下载中…";
              if (j.status !== "running") {
                if (j.status === "done") toast("本机识别模型已准备好");
                else fail(new Error(j.error || "下载失败"));
                break;
              }
              await new Promise((r) => setTimeout(r, 500));
            }
          } catch (err) {
            fail(err);
          }
          renderLocalAsr();
        };
      }
    } catch (_) {
    }
  }
  function renderTeacherList(selectId) {
    $("#teacherList").innerHTML = S.teachers.map((t) => `<button data-tid="${t.id}">${esc(t.name)}</button>`).join("") + '<button class="add" data-tid="__new">＋ 添加老师</button>';
    editTeacher(selectId ? teacherById(selectId) : null);
  }
  function editTeacher(t) {
    editingTeacher = t ? t.id : null;
    $$("#teacherList button").forEach((b) => b.classList.toggle("active", b.dataset.tid === (t ? t.id : "__new")));
    $("#tName").value = t ? t.name : "";
    setTermsFile(t ? t.terms_file || "" : "");
    $("#tAbout").value = t ? t.about : "";
    $("#tTerms").value = t ? t.terms : "";
    $("#tNotes").value = t ? t.notes || "" : "";
    $("#tLang").value = t ? t.lang : "zh";
    $("#tFolder").value = t ? t.folder : "";
    $("#tOwnTemplate").checked = !!(t && t.template);
    $("#tTemplate").value = t && t.template || S.settings.summary_template || S.defaultTemplate;
    $("#tTemplateField").hidden = !$("#tOwnTemplate").checked;
    $("#tDelete").hidden = !t;
    $("#tMsg").textContent = "";
    countTerms();
  }
  function countTerms() {
    const lines = $("#tTerms").value.split(/\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith("#"));
    const forced = lines.filter((x) => /(=>|->|→)\s*[!！]/.test(x)).length;
    const hints = lines.filter((x) => /=>|->|→/.test(x)).length - forced;
    const words = lines.filter((x) => !/=>|->|→/.test(x)).join(",").split(/[,，、;；]+/).filter((x) => x.trim()).length;
    $("#tTermsHint").textContent = `${words} 个术语，${hints} 条识别错误参考，${forced} 条直接替换。`;
    const n = $("#tNotes").value.length;
    $("#tNotesHint").textContent = n ? `${n} 个字${n > 2e4 ? "（超过 20000 字的部分不会发给 AI）" : ""}` : "";
  }
  var TERMS_FILE_HINT = "关联后，软件每次都读这个文件的最新内容：以后只在 Obsidian 里改术语表就行。";
  async function setTermsFile(path, preview) {
    const el = $("#tFile");
    el.dataset.path = path || "";
    el.textContent = path || "没有关联";
    el.title = path || "";
    $("#tFileClear").hidden = !path;
    $("#tFileActions").hidden = !path;
    if (!path) {
      $("#tFileHint").textContent = TERMS_FILE_HINT;
      return;
    }
    try {
      const r = preview || await api("terms_preview", { path });
      if (($("#tFile").dataset.path || "") !== path) return;
      $("#tFileHint").textContent = `从文件里读到 ${r.words} 个术语、${r.hints} 条识别错误参考、${r.forced || 0} 条直接替换。` + (r.dups ? `有 ${r.dups} 处重复。` : "没有重复的条目。");
    } catch (e) {
      $("#tFileHint").textContent = "⚠ " + e.message;
    }
  }
  function teacherForm() {
    return {
      id: editingTeacher,
      name: $("#tName").value,
      display: (teacherById(editingTeacher || "") || {}).display || "",
      terms_file: $("#tFile").dataset.path || "",
      about: $("#tAbout").value,
      terms: $("#tTerms").value,
      notes: $("#tNotes").value,
      lang: $("#tLang").value,
      folder: $("#tFolder").value,
      template: $("#tOwnTemplate").checked ? $("#tTemplate").value : ""
    };
  }
  function teacherFormDirty() {
    if (!$("#tName")) return false;
    const f = teacherForm();
    const t = teacherById(editingTeacher || "");
    if (!t) return !!f.name.trim();
    return ["name", "terms_file", "about", "terms", "notes", "lang", "folder", "template"].some((k) => String(f[k] || "").trim() !== String(t[k] || "").trim());
  }
  async function viewTermsFile(path) {
    try {
      const r = await api("terms_view", { path });
      const name = path.split(/[\\/]/).pop() || "";
      const nd = (r.dup_terms || []).length + (r.dup_errors || []).length;
      $("#tvTitle").textContent = name.replace(/\.md$/i, "");
      $("#tvInfo").textContent = `软件从这份文件里读到 ${r.words.length} 个术语、${r.hints.length} 条识别错误参考、${r.forced.length} 条直接替换。这里只能看；要改请点「在 Obsidian 里打开」，改完保存，软件下次就用改过的。`;
      const pair = ([a, b]) => `<li>${esc(a)} → ${esc(b)}</li>`;
      $("#tvBody").innerHTML = `<details ${nd ? "open" : ""}><summary>重复检查：${nd ? `${nd} 处重复` : "没有重复"}</summary>` + (nd ? '<p class="muted">同一个术语、同一条「错写 → 正确」在文件里出现了不止一次。软件读的时候只算一次，不影响使用；想让文件干净，可以在 Obsidian 里删掉多余的那一行。「识别错误对照」和「直接替换」两张表都有的，留在「直接替换」里就够了（直接替换的也会作为参考给 AI）。</p><ul>' + r.dup_terms.map((d) => `<li>术语「${esc(d.term)}」：${d.where.map(esc).join("；")}</li>`).join("") + r.dup_errors.map((d) => `<li>「${esc(d.wrong)} → ${esc(d.right)}」：${d.where.map(esc).join("；")}</li>`).join("") + "</ul>" : "") + `</details><details><summary>术语（${r.words.length} 个，识别时当热词）</summary><p class="tv-words">${r.words.map((w) => `<span class="tv-word">${esc(w)}</span>`).join("")}</p></details><details><summary>识别错误参考（${r.hints.length} 条，AI 校对时结合上下文判断）</summary><ul>${r.hints.map(pair).join("")}</ul></details><details><summary>直接替换（${r.forced.length} 条，识别完直接改）</summary><ul>${r.forced.map(pair).join("")}</ul></details>`;
      $("#tvOpen").onclick = () => openTermsFile(path, r.uri);
      $("#dlgTermsView").showModal();
    } catch (e) {
      fail(e);
    }
  }
  function openTermsFile(path, uri) {
    if (uri) api("reveal", { target: uri });
    else {
      api("reveal", { target: path });
      toast("这份文件不在设置的 Obsidian 库里，在资源管理器里显示它");
    }
  }
  function setDocTeacher(id) {
    if (!S.doc || (S.doc.teacher || "") === (id || "")) return;
    S.doc.teacher = id || "";
    renderTeacherSelect();
    window.markDirty?.();
  }
  function getEditingTeacher() {
    return editingTeacher;
  }
  function setEditingTeacher(id) {
    editingTeacher = id;
  }
  async function saveTeacher() {
    const t = teacherForm();
    if (!t.name.trim()) {
      $("#tName").focus();
      toast("请填写名称", { error: true });
      return false;
    }
    try {
      const r = await api("teacher_save", { teacher: t });
      S.teachers = r.teachers;
      renderTeacherList(r.teacher.id);
      renderTeacherSelect();
      bridge10?.renderLibrary();
      markNav();
      $("#tMsg").textContent = "✓ 已保存";
      $("#tMsg").className = "test-result ok";
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }
  async function deleteTeacher() {
    const t = teacherById(editingTeacher || "");
    if (!t || !await showConfirm(`删除「${t.name}」和这份术语表？`, { okText: "删除", danger: true })) return;
    const r = await api("teacher_delete", { id: t.id });
    S.teachers = r.teachers;
    renderTeacherList(S.teachers[0] && S.teachers[0].id);
    renderTeacherSelect();
    markNav();
  }
  async function checkUpdate(auto = false) {
    const info = $("#updateInfo");
    if (S.updateJob) return;
    if (!auto) {
      info.textContent = "正在检查…";
      $("#btnCheckUpdate").disabled = true;
    }
    try {
      const r = await api("check_update", { auto: !!auto });
      S.update = r;
      $("#btnUpdateNow").hidden = !(r.newer && r.can_auto);
      $("#btnGoDownload").hidden = !r.newer;
      $("#updateNotes").hidden = !(r.newer && r.notes);
      if (r.newer && r.notes) $("#updateNotesBody").innerHTML = renderPlainMarkdown(r.notes);
      info.textContent = r.newer ? `有新版本 ${r.latest}（${r.date} 发布），你现在用的是 ${r.current || "开发版"}` + (r.can_auto ? "" : `。${r.why}`) : `已经是最新版本（${r.current || "开发版"}）`;
      if (r.newer && auto) {
        toast(`猛人学习有新版本 ${r.latest}`, {
          ms: 15e3,
          action: r.can_auto ? { label: "下载并更新", run: () => {
            openSettings("about");
            startUpdate();
          } } : { label: "去下载页", run: () => api("reveal", { target: r.url }) }
        });
      }
    } catch (e) {
      if (!auto) info.textContent = e.message;
    } finally {
      $("#btnCheckUpdate").disabled = false;
    }
  }
  async function startUpdate() {
    const r = S.update;
    if (!r || !r.newer || S.updateJob) return;
    const info = $("#updateInfo");
    const btns = (on) => {
      $("#btnUpdateNow").hidden = on;
      $("#btnCheckUpdate").disabled = on;
      $("#btnUpdateStop").hidden = !on;
    };
    let job;
    try {
      const { job: id } = await api("update_download", {});
      S.updateJob = id;
      btns(true);
      info.textContent = "正在连接 GitHub…";
      for (; ; ) {
        job = (await api("job", { id })).job;
        if (job.status !== "running") break;
        info.textContent = (job.message || "正在下载新版本…") + (job.progress > 0 ? `（${Math.round(job.progress * 100)}%）` : "");
        await new Promise((res) => setTimeout(res, 500));
      }
    } catch (e) {
      job = { status: "error", error: e.message };
    }
    S.updateJob = null;
    btns(false);
    if (job.status !== "done") {
      info.textContent = job.status === "cancelled" || /已停止/.test(job.error || "") ? "已停止下载" : job.error || "下载没成功";
      $("#btnUpdateNow").hidden = false;
      return;
    }
    info.textContent = `新版本 ${r.latest} 已经下载好、核对无误`;
    const busy = S.job || S.detached.size || S.bg.some((x) => x.status === "waiting" || x.status === "running");
    const ok = await showConfirm(
      `新版本 ${r.latest} 已经下载好。

换新版本时猛人学习会先保存、退出，换好后自动重新打开（大约十几秒）。` + (busy ? "\n正在进行的整理会停下，已经做完的步骤都保存了。" : "") + "\n\n现在就换吗？",
      { title: "软件更新", okText: "立即更新" }
    );
    if (!ok) {
      $("#btnUpdateNow").hidden = false;
      return;
    }
    info.textContent = "正在换新版本，猛人学习马上会关闭，换好后自动打开…";
    try {
      const a = await api("update_apply", {});
      if (a.fake) info.textContent = "（界面自测：假装换好了新版本）";
    } catch (e) {
      info.textContent = e.message;
      $("#btnUpdateNow").hidden = false;
    }
  }
  function bindSettings(b) {
    bridge10 = b;
    const btnSettings = $("#btnSettings");
    if (btnSettings) btnSettings.onclick = () => openSettings();
    $("#teacherSelect").onchange = (e) => {
      const val = e.target.value;
      if (val === "__manage") {
        renderTeacherSelect();
        openSettings("teachers");
        return;
      }
      if (S.doc) {
        S.doc.teacher = val;
        window.markDirty?.();
        toast(val ? `这个视频用「${teacherById(val)?.name}」的术语表` : "这个视频不用术语表");
      }
    };
    $("#settingsNav").onclick = (e) => {
      const btn = e.target.closest("button");
      if (btn) showSection(btn.dataset.sec);
    };
    $("#themePick").onclick = (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const th = btn.dataset.theme || btn.dataset.th;
      if (!th) return;
      const dlg = $("#dlgSettings");
      dlg._draft.theme = th;
      $$("#themePick button").forEach((x) => x.classList.toggle("active", x === btn));
      applyLook(dlg._draft);
    };
    $("#accentPick").onclick = (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const ac = btn.dataset.accent || btn.dataset.ac;
      if (!ac) return;
      const dlg = $("#dlgSettings");
      dlg._draft.accent = ac;
      $$("#accentPick button").forEach((x) => x.classList.toggle("active", x === btn));
      const custom = $("#accentCustom");
      if (custom) custom.value = ac;
      applyLook(dlg._draft);
    };
    $("#accentPick").addEventListener("input", (e) => {
      const inp = e.target.closest("#accentCustom");
      if (!inp) return;
      const dlg = $("#dlgSettings");
      dlg._draft.accent = inp.value;
      $$("#accentPick button").forEach((x) => x.classList.remove("active"));
      applyLook(dlg._draft);
    });
    $("#dbAdd").onclick = () => {
      $("#dbMore").insertAdjacentHTML("beforeend", dbRowHTML({}, $$("#dbMore .db-acct").length + 2));
      $("#dbMore .db-acct:last-child .db-name").focus();
    };
    $("#dbMore").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-db-del]");
      if (btn) btn.closest(".db-acct")?.remove();
    });
    $("#dbSpent").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-db-revive]");
      if (btn) reviveDoubao(btn.dataset.dbRevive);
    });
    $$("input[name=dbAuth]").forEach((r) => {
      r.onchange = refreshDoubaoFields;
    });
    $$("[data-clear]").forEach((btn) => btn.onclick = () => {
      const el = $(`[data-k="${btn.dataset.clear}"]`);
      el.value = "";
      el.dataset.cleared = "1";
      el.placeholder = "保存后清除";
    });
    $("#setCancel").onclick = () => $("#dlgSettings").close();
    $("#dlgSettings").addEventListener("close", () => {
      clearInterval(codexPoll);
      clearInterval(chatgptPoll);
      applyLook();
    });
    $("#setSave").onclick = () => saveSettings(true);
    $("#resetTemplate").onclick = () => {
      $("#summaryTemplate").value = S.defaultTemplate;
    };
    $$("[data-dir]").forEach((btn) => btn.onclick = () => api("open_dir", { which: btn.dataset.dir }).catch(fail));
    $("#btnApplyGeminiPlanA")?.addEventListener("click", applyGeminiPlanA);
    $("#btnCheckUpdate").onclick = () => checkUpdate(false);
    $("#btnGoDownload").onclick = () => S.update && api("reveal", { target: S.update.url }).catch(fail);
    $("#btnUpdateNow").onclick = () => startUpdate();
    $("#btnUpdateStop").onclick = () => S.updateJob && api("update_cancel", { id: S.updateJob }).catch(fail);
    $("#aboutHome").onclick = (e) => {
      e.preventDefault();
      api("reveal", { target: "https://github.com/longpeng1413/mengren-learning" }).catch(fail);
    };
    $$("[data-test]").forEach((btn) => btn.onclick = async () => {
      const out = btn.parentElement.querySelector(".test-result");
      out.className = "test-result";
      out.textContent = "先保存设置，再测试…";
      if (!await saveSettings(false)) return;
      out.textContent = "测试中…";
      try {
        const r = await api("test", { provider: btn.dataset.test, kind: btn.dataset.kind });
        out.textContent = "✓ " + r.message;
        out.classList.add("ok");
        if (btn.dataset.test === "doubao") {
          await refreshSettingsOnly();
          renderDoubaoAccounts();
        }
      } catch (e) {
        out.textContent = "✗ " + e.message;
        out.classList.add("bad");
      }
    });
    $$("[data-models]").forEach((btn) => btn.onclick = async () => {
      const name = btn.dataset.models;
      if (!await saveSettings(false)) return;
      btn.disabled = true;
      const label = btn.textContent;
      btn.textContent = "获取中…";
      try {
        const { models } = await api("models", { provider: name });
        const input = $(`[data-k="providers.${name}.chat_model"]`);
        const cb = getCombobox(input);
        if (cb) cb.setModels(models);
        else setCachedModels(name, models);
        refreshComboboxProvider(name);
        toast(`找到 ${models.length} 个模型，已缓存并可点击选择`);
        if (!input.value && models[0]) input.value = models[0].id;
        input.focus();
        cb?.open(false);
      } catch (e) {
        fail(e);
      }
      btn.disabled = false;
      btn.textContent = label;
    });
    $("#codexDone").onclick = async () => {
      try {
        const r = await api("codex_finish", { url: $("#codexUrl").value });
        if (r.status === "done") codexDone(r);
        else toast("还没有拿到登录结果");
      } catch (e) {
        fail(e);
      }
    };
    $("#chatgptDone").onclick = async () => {
      try {
        const r = await api("chatgpt_finish", { url: $("#chatgptUrl").value });
        if (r.status === "done") chatgptDone(r);
        else toast("还没有拿到授权结果");
      } catch (e) {
        fail(e);
      }
    };
    $("#teacherList").onclick = async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (teacherFormDirty() && !await saveTeacher()) return;
      if (btn.dataset.tid !== "__new" && !teacherById(btn.dataset.tid)) return;
      editTeacher(btn.dataset.tid === "__new" ? null : teacherById(btn.dataset.tid));
      if (btn.dataset.tid === "__new") $("#tName").focus();
    };
    $("#tSave").onclick = saveTeacher;
    $("#tDelete").onclick = deleteTeacher;
    $("#tFilePick").onclick = async () => {
      try {
        const r = await api("terms_preview", {});
        if (!r.path) return;
        await setTermsFile(r.path, r);
        if ($("#tNotes").value.trim() && await showConfirm("关联文件后，文件内容会自动作为「术语说明」给 AI。要清空下方「术语说明」框里的旧内容吗？")) {
          $("#tNotes").value = "";
          countTerms();
        }
        toast("已选择术语表文件，记得点「保存这位老师」");
      } catch (e) {
        fail(e);
      }
    };
    $("#tFileClear").onclick = () => setTermsFile("");
    $("#tFileView").onclick = () => {
      const path = $("#tFile").dataset.path;
      if (path) viewTermsFile(path);
    };
    $("#tImport").onclick = async () => {
      try {
        const r = await api("pick_text");
        if (r.text == null) return;
        if ($("#tNotes").value.trim() && !await showConfirm("用这个文件替换现在的术语说明？", { title: "导入术语说明" })) return;
        $("#tNotes").value = String(r.text).trim();
        countTerms();
        toast(`已导入「${r.name}」，记得点「保存这位老师」`);
      } catch (e) {
        fail(e);
      }
    };
    $("#tFileOpen").onclick = async () => {
      const p = $("#tFile").dataset.path;
      if (!p) return;
      try {
        const r = await api("terms_view", { path: p });
        api("reveal", { target: r.uri || p });
      } catch (e) {
        fail(e);
      }
    };
    $("#tTerms").oninput = countTerms;
    $("#tNotes").oninput = countTerms;
    $("#tOwnTemplate").onchange = (e) => {
      $("#tTemplateField").hidden = !e.target.checked;
    };
    $("#pickBookFolder").onclick = async () => {
      const vault = $('[data-k="obsidian.vault"]').value.replace(/[\\/]+$/, "");
      const { path: p } = await api("pick_folder", { start: vault });
      if (!p) return;
      if (!p.toLowerCase().startsWith(vault.toLowerCase())) {
        toast("请选择库里面的文件夹", { error: true });
        return;
      }
      $('[data-k="obsidian.book_folder"]').value = p.slice(vault.length).replace(/^[\\/]+/, "").replace(/\\/g, "/");
    };
    $("#pickBookRules").onclick = async () => {
      const { path: p } = await api("pick_file", { kind: "text" });
      if (p) $('[data-k="book_rules_file"]').value = p;
    };
    $("#pickVault").onclick = async () => {
      const { path: p } = await api("pick_folder", { start: $('[data-k="obsidian.vault"]').value });
      if (p) $('[data-k="obsidian.vault"]').value = p;
    };
    $("#pickFolder").onclick = async () => {
      const vault = $('[data-k="obsidian.vault"]').value.replace(/[\\/]+$/, "");
      const { path: p } = await api("pick_folder", { start: vault });
      if (!p) return;
      if (!p.toLowerCase().startsWith(vault.toLowerCase())) {
        toast("请选择库里面的文件夹", { error: true });
        return;
      }
      $('[data-k="obsidian.folder"]').value = p.slice(vault.length).replace(/^[\\/]+/, "").replace(/\\/g, "/");
    };
    $("#btnExportSettings").onclick = async () => {
      try {
        const r = await api("export_settings", { keys: $("#exKeys").checked, library: $("#exLibrary").checked });
        if (r.path) {
          $("#ioMsg").textContent = "✓ 已导出";
          $("#ioMsg").className = "test-result ok";
        }
      } catch (e) {
        fail(e);
      }
    };
    $("#btnImportSettings").onclick = async () => {
      try {
        const r = await api("import_settings");
        if (r.imported) {
          await loadSettings();
          openSettings("about");
          toast("设置已导入");
        }
      } catch (e) {
        fail(e);
      }
    };
    $("#btnStorage").onclick = async () => {
      try {
        const r = await api("set_storage", { pick: true });
        if (r.changed) {
          $("#aboutRoot").textContent = r.root;
          toast("更改后重启软件生效");
        }
      } catch (e) {
        fail(e);
      }
    };
    $("#btnStorageReset").onclick = async () => {
      try {
        const r = await api("set_storage", { path: "" });
        if (r.changed) {
          $("#aboutRoot").textContent = r.root + "（软件所在文件夹）";
          toast("已恢复默认，重启后生效");
        }
      } catch (e) {
        fail(e);
      }
    };
    $("#clearCache").onclick = async () => {
      if (!await showConfirm("清空缓存？（不会删字幕、设置和原视频）", { okText: "清空", danger: true })) return;
      try {
        const r = await api("cache_clear");
        $("#aboutCacheSize").textContent = mb(r.cache);
        toast(`已释放 ${mb(r.freed)}`);
      } catch (e) {
        fail(e);
      }
    };
  }

  // src/modules/help.ts
  var HELP_FACE = {
    btnDoubts: "存疑 N",
    btnSummary: "生成课程重点",
    btnTerms: "新术语 N",
    btnEditSummary: "编辑",
    btnSave: "保存"
  };
  var HELP_TIP = {
    btnSave: "保存（Ctrl+S；改了会自动保存）"
  };
  function helpSumToolsHTML(tpl) {
    return sumToolsHTML(tpl === "sum-head" ? "head" : "item");
  }
  function fillHelpBtns(box) {
    let els;
    if (box.dataset.tpl) {
      const tmp = document.createElement("div");
      tmp.innerHTML = box.dataset.tpl === "cue" ? cueToolsHTML() : helpSumToolsHTML(box.dataset.tpl);
      els = [...tmp.children];
    } else {
      const row = $(box.dataset.from);
      els = row ? $$(":scope > .search, :scope > .btn, :scope > label, :scope > .menu-wrap > .btn", row).filter((el) => el.id !== "loopHint") : [];
    }
    box.innerHTML = "<table>" + els.map((el) => {
      const search = el.matches(".search");
      const tip = search ? "搜索字幕（Enter 跳到下一个）" : HELP_TIP[el.id] || el.title;
      if (!tip) return "";
      const icon = el.querySelector("svg, b.aa");
      const text2 = HELP_FACE[el.id] || [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
      const face = (icon ? icon.outerHTML : "") + (search ? "" : esc(text2));
      return `<tr><td><span class="btn small hb-face${el.classList.contains("switch") ? " hb-switch" : ""}">${face}</span></td><td>${esc(tip)}</td></tr>`;
    }).join("") + "</table>";
  }
  function showHelp(sec) {
    $$("#helpNav [data-h]").forEach((b) => b.classList.toggle("active", b.dataset.h === sec));
    $$("#helpBody section").forEach((el) => {
      el.hidden = el.dataset.h !== sec;
    });
    $$(`#helpBody section[data-h="${sec}"] .help-btns`).forEach(fillHelpBtns);
    const body = $("#helpBody");
    if (body) body.scrollTop = 0;
  }
  function openHelp(sec) {
    const dlg = $("#dlgHelp");
    if (!dlg) return;
    dlg.classList.toggle("help-focus", !!sec);
    showHelp(sec || "start");
    dlg.showModal();
  }
  function bindHelp() {
    $("#btnHelpTop")?.addEventListener("click", () => openHelp());
    $("#btnHelp2")?.addEventListener("click", () => openHelp());
    $("#btnHelp")?.addEventListener("click", () => openHelp("area-subs"));
    $("#btnAiHelp")?.addEventListener("click", () => openHelp("area-sum"));
    $("#helpClose")?.addEventListener("click", () => $("#dlgHelp")?.close());
    $("#helpFull")?.addEventListener("click", () => {
      $("#dlgHelp")?.classList.remove("help-focus");
      showHelp("start");
    });
    $("#helpNav")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-h]");
      if (b) showHelp(b.dataset.h);
    });
    $("#dlgHelp")?.addEventListener("click", (e) => {
      const go = e.target.closest("[data-go]");
      if (go) {
        $("#dlgHelp")?.classList.remove("help-focus");
        showHelp(go.dataset.go);
      }
    });
  }

  // src/main.ts
  function closeMenus() {
    $$(".menu.open").forEach((m) => m.classList.remove("open"));
    hideCtx();
  }
  function releaseMedia() {
    const v = $("#video");
    try {
      v?.pause();
      v?.removeAttribute("src");
      v?.load();
    } catch (_) {
    }
    const pdf = $("#bookPdf");
    if (pdf && pdf.getAttribute("src")) pdf.src = "about:blank";
  }
  function busyNotice(d) {
    if (d.busy) toast(`后台正在自动整理这节课（${d.busy.since} 开始）。整理完之前在这里改的内容，保存时会先问你。`, { ms: 9e3 });
  }
  function updateButtons() {
    if (S.mode === "book") {
      const btnSumShot = $("#btnSumShot");
      if (btnSumShot) btnSumShot.hidden = true;
      const busy2 = !!S.job;
      const done = S.doc && (S.doc.chapters || []).some((c) => (c.md || "").trim());
      $("#btnSave").disabled = !S.doc;
      $("#btnClip").disabled = !done || busy2;
      ["#bkRun", "#bkRunAll", "#bkAiToc", "#bkAddCh"].forEach((s) => {
        $(s).disabled = busy2;
      });
      $("#bkOverview").disabled = busy2 || !done;
      return;
    }
    const has = S.doc && S.doc.segments.length > 0;
    const busy = !!S.job;
    $("#btnTranscribe").disabled = !S.doc || busy;
    $("#btnPipeline").disabled = !S.doc || busy;
    $("#btnCorrect").disabled = !has || busy;
    $("#btnTranslate").disabled = !has || busy;
    $("#btnSave").disabled = !S.doc;
    $("#btnExport").disabled = !has;
    $("#btnClip").disabled = !has;
    $("#btnSummary").disabled = !has;
    const vid = !!(S.info && S.info.has_video);
    const subShot = $("#btnSubShot");
    subShot.hidden = !vid;
    subShot.disabled = !has || busy;
    $("#btnSubPrint").disabled = $("#btnSubPdf").disabled = !has;
    $("#btnReview").disabled = !has || busy || !(S.doc && (S.doc.summary || "").trim()) || !!S.chatAbort;
    const isSumTab = !!$('.ai-tabs .tab[data-tab="summary"]')?.classList.contains("active");
    const sumShot = $("#btnSumShot");
    sumShot.hidden = !vid || !isSumTab;
    sumShot.disabled = !(S.doc && (S.doc.summary || "").trim()) || busy || !!S.chatAbort;
    const btnPrint = $("#btnPrint");
    const btnPdf = $("#btnPdf");
    btnPrint.hidden = !isSumTab;
    btnPdf.hidden = !isSumTab;
    const printTsWrap = $("#optPrintTsSumWrap");
    if (printTsWrap) printTsWrap.hidden = !isSumTab;
    btnPrint.disabled = btnPdf.disabled = !(S.doc && (S.doc.summary || "").trim()) || !!S.chatAbort;
    const btnTerms = $("#btnTerms");
    btnTerms.disabled = !has || busy;
    const pend = S.doc && S.doc.terms_pending;
    const nPend = pend ? pend.terms.length + pend.errors.length : 0;
    btnTerms.textContent = nPend ? `新术语 ${nPend}` : "新术语";
    btnTerms.classList.toggle("primary", !!nPend);
    $("#btnSend").disabled = !has;
  }
  async function reloadDoc() {
    if (S.dirty) await save();
    const r = await api("doc", { path: S.path });
    S.doc = r.doc;
    S.rev = r.doc.rev || 0;
    S.lastSaved = r.doc.updated || S.lastSaved;
    S.dirty = false;
    S.docStale = !!r.stale;
    S.summaryChanges = r.summary_changes || 0;
    S.summaryOutdated = !!r.summary_outdated;
    S.pending = r.pending || [];
    syncLibFromDoc();
  }
  function renderDoc() {
    if (S.mode === "book") {
      renderBook();
      updateButtons();
      updateSaveLabel();
      return;
    }
    renderTeacherSelect();
    renderCues();
    renderSummary();
    updateButtons();
    updateSaveLabel();
    $("#optReviewed").checked = !!S.doc.reviewed;
  }
  async function pickAndOpen() {
    try {
      const { path } = await api("pick_media");
      if (path) openPath(path);
    } catch (e) {
      fail(e);
    }
  }
  function renderVersions() {
    const m = $("#menuVersions");
    if (!m) return;
    const vs = S.doc && S.doc.versions || [];
    m.innerHTML = `<div class="menu-label">历史版本</div>` + (vs.length ? vs.map((v, i) => `<button class="menu-item" data-ver="${i}">恢复：${esc(v.at)}（${v.count} 句）</button>`).join("") : '<div class="menu-label">还没有保存过历史版本</div>') + `<div class="menu-sep"></div><button class="menu-item danger" data-ver="clear" ${S.doc && S.doc.segments.length ? "" : "disabled"}>清空当前字幕</button>`;
  }
  async function showRecent(target) {
    try {
      const { items } = await api("recent");
      target.innerHTML = items.length ? '<div class="menu-label">最近打开</div>' + items.slice(0, 6).map((r) => `<button class="menu-item" data-open="${esc(r.path)}" title="${esc(r.path)}">${esc(r.title)}<small>${esc(r.path)}</small></button>`).join("") : "";
    } catch (e) {
      fail(e);
    }
  }
  function bindGlobal() {
    const v = $("#video");
    $("#btnOpen").onclick = pickAndOpen;
    $("#btnOpen2").onclick = pickAndOpen;
    $("#btnSave").onclick = () => {
      if (S.doc) {
        S.dirty = true;
        save(false);
      }
    };
    $("#btnClip").onclick = () => {
      if (S.doc) {
        if (S.mode === "book") bookClip();
        else doClip();
      }
    };
    $("#btnExport").onclick = (e) => {
      e.stopPropagation();
      const m = $("#menuExport");
      const o = !m.classList.contains("open");
      closeMenus();
      if (o) m.classList.add("open");
    };
    $$("#menuExport [data-export]").forEach((b) => b.onclick = async () => {
      closeMenus();
      if (!S.doc) return;
      const fmtKind = b.dataset.export;
      const mode = $("input[name=exMode]:checked")?.value || "both";
      const stamps = $("#exStamps")?.checked ?? true;
      try {
        const r = await api("export", { path: S.path, doc: S.doc, format: fmtKind, mode, stamps });
        if (r.path) toast("已下载：" + r.path);
      } catch (e) {
        fail(e);
      }
    });
    $("#btnVersions").onclick = (e) => {
      e.stopPropagation();
      const m = $("#menuVersions");
      const o = !m.classList.contains("open");
      closeMenus();
      if (o) {
        renderVersions();
        m.classList.add("open");
      }
    };
    $("#menuVersions").addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest("[data-ver]");
      if (b && !b.disabled) {
        closeMenus();
        useVersion(b.dataset.ver);
      }
    });
    document.addEventListener("click", (e) => {
      const target = e.target;
      const recentItem = target.closest("#recentList [data-open]");
      if (recentItem) {
        closeMenus();
        openPath(recentItem.dataset.open);
        return;
      }
      if (!target.closest(".menu, #ctxMenu, [data-area-text], #areaTextMenu")) closeMenus();
    });
    const dz = $("#dropZone");
    const hasFiles = (e) => !!e.dataTransfer && [...e.dataTransfer.types || []].includes("Files");
    document.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (hasFiles(e)) dz.classList.add("drag");
    });
    document.addEventListener("dragleave", (e) => {
      if (!e.relatedTarget) dz.classList.remove("drag");
    });
    document.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("drag");
      const files = e.dataTransfer && e.dataTransfer.files;
      const w = window;
      if (!files || !files.length || !(w.chrome && w.chrome.webview && w.chrome.webview.postMessageWithAdditionalObjects)) return;
      w.chrome.webview.postMessageWithAdditionalObjects("FilesDropped", files);
      api("dropped", { names: [...files].map((f) => f.name) }).then((r) => {
        if (r.path) openPath(r.path);
      }).catch(fail);
    });
    document.addEventListener("keydown", (e) => {
      if (document.querySelector("dialog[open]")) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (ctrl && key === "p") {
        e.preventDefault();
        openCommandPalette();
        return;
      }
      if (ctrl && key === "k" && !e.shiftKey) {
        e.preventDefault();
        openCommandPalette();
        return;
      }
      if (S.view === "mentor") return;
      const inField = e.target.closest("input, textarea, select, [contenteditable]");
      if (ctrl && key === "s") {
        e.preventDefault();
        if (S.doc) {
          S.dirty = true;
          save(false);
        }
        return;
      }
      if (ctrl && key === "o") {
        e.preventDefault();
        pickAndOpen();
        return;
      }
      if (!S.doc || S.mode === "book") return;
      if (ctrl && e.key === "ArrowLeft") {
        e.preventDefault();
        v.currentTime = Math.max(0, v.currentTime - 3);
        return;
      }
      if (ctrl && e.key === "ArrowRight") {
        e.preventDefault();
        v.currentTime += 3;
        return;
      }
      if (ctrl && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        const segs = Array.isArray(S.doc.segments) ? S.doc.segments : [];
        if (!segs.length) return;
        const i = clamp(S.active + (e.key === "ArrowUp" ? -1 : 1), 0, segs.length - 1);
        if (segs[i]) {
          seek(segs[i].start, !v.paused);
          S.loopIdx = i;
          ensureCueRendered(i)?.scrollIntoView({ block: "center" });
        }
        return;
      }
      if (ctrl && key === "z" && !e.shiftKey && !inField) {
        e.preventDefault();
        if (S.undoTarget === "sum") {
          if (!sumUndo()) undo();
        } else if (S.undo.length) undo();
        else sumUndo();
        return;
      }
      if (ctrl && (key === "y" || key === "z" && e.shiftKey) && !inField) {
        e.preventDefault();
        if (S.undoTarget === "sum") {
          if (!sumRedo()) redo();
        } else if (S.redo.length) redo();
        else sumRedo();
        return;
      }
      if (ctrl && key === "f") {
        e.preventDefault();
        $("#search")?.focus();
        return;
      }
      if (e.key === " " && !inField && !e.target.closest("button")) {
        e.preventDefault();
        v.paused ? v.play() : v.pause();
      }
    });
    window.addEventListener("resize", () => applyLayout());
  }
  window.addEventListener("error", (e) => logToFile("error", `${e.message} @ ${e.filename}:${e.lineno}:${e.colno}
${e.error && e.error.stack || ""}`));
  window.addEventListener("unhandledrejection", (e) => logToFile("error", "未处理的异步错误：" + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  installEventBridge();
  initThemeAndLayoutUi();
  ttsInit();
  bindShotEditor();
  bindHelp();
  initJobs({
    updateButtons,
    loadLibrary,
    reloadDoc,
    renderDoc,
    openPath,
    doClip,
    openTerms,
    renderSummary,
    renderSummaryStale,
    renderCues
  });
  bindSubtitles({
    syncLibFromDoc,
    updateButtons,
    renderSummaryStale,
    savePosition,
    openPath,
    seek,
    updateActive,
    runSearch,
    refollowActiveCue,
    followCue,
    showLightbox,
    sumUndo,
    openSizeMenu,
    sizeAllShots
  });
  bindSubSearch({
    ensureCueRendered,
    cueEl,
    updateCueHighlights,
    snapshot,
    recordFix,
    markDirty,
    renderCues
  });
  bindPlayer({
    setMode,
    switchView,
    revealInLibrary,
    renderLibrary,
    patchLibDomOnly,
    libFiles,
    busyNotice,
    renderTeacherSelect,
    renderSummary,
    renderChat,
    updateButtons,
    updateLoopHint,
    flushSave,
    toggleSummaryEdit,
    openBook,
    runJob,
    stopTts: ttsStop,
    isSummaryEditing
  });
  bindLibrary({
    openPath,
    flushSave,
    switchView,
    openDistill,
    teacherOptions,
    teacherById,
    fillDbPickers,
    releaseMedia
  });
  bindSummary({
    syncLibFromDoc,
    updateButtons,
    loadLibrary,
    seek,
    runSteps,
    renderDoc,
    stepResult,
    stageOf,
    reviewToast,
    liveView,
    ttsPauseSummaryEdit: (box) => TTS.pauseSummaryEdit(box),
    ttsResumeSummaryEdit: () => TTS.resumeSummaryEdit(),
    ttsBeforeSummaryRender: (box) => TTS.beforeSummaryRender(box),
    ttsAfterSummaryRender: (pb) => TTS.afterSummaryRender(pb)
  });
  bindChatAndActions({
    teacherById,
    teacherOptions,
    renderTeacherSelect,
    fillDbPickers,
    updateButtons,
    renderDoc,
    loadLibrary,
    refreshSettingsOnly,
    openSettings
  });
  bindBook({
    revealInLibrary,
    renderTeacherSelect,
    updateButtons,
    updateSaveLabel,
    renderLibrary,
    syncLibFromDoc,
    busyNotice,
    renderDoc,
    runJob,
    stopTts: ttsStop
  });
  bindMentor({
    renderLibrary,
    openPath,
    seek,
    closeMenus,
    stopTts: ttsStop,
    roundOn: () => !!R.mode,
    loadRounds,
    roundListHTML,
    renderRoundHead,
    renderRoundMsgs,
    roundAsk,
    openMulti
  });
  bindRound();
  bindSettings({
    renderLibrary,
    updateButtons
  });
  initTaskCenter({
    applyBg,
    openPath,
    pollBg
  });
  initCommandPalette({
    libFiles,
    kindOf,
    openPath,
    openSettings,
    openTaskCenter,
    switchView,
    openMentor,
    toggleTheme: () => $("#btnTheme")?.click(),
    saveDoc: () => {
      if (S.doc) {
        S.dirty = true;
        save(false);
      }
    },
    openPipeline,
    doClip: () => {
      if (S.doc) {
        if (S.mode === "book") bookClip();
        else doClip();
      }
    },
    getMentors: () => M.list || []
  });
  bindGlobal();
  window.flushSave = flushSave;
  window.prepareClose = async function() {
    S.closing = true;
    try {
      await Promise.race([flushSave(), sleep(3e3)]);
    } catch (e) {
      logToFile("error", "关闭前保存失败：" + (e.message || e));
    } finally {
      try {
        await window.pywebview.api.call("quit", {});
      } catch (_) {
      }
    }
  };
  window.addEventListener("beforeunload", () => {
    if (S.dirty) save();
  });
  Object.assign(window, {
    $,
    $$,
    S,
    M,
    R,
    SE,
    TTS,
    TEXT_AREAS,
    BOOK_FILE_RE,
    api: rawApi,
    safeSetHtml,
    md,
    bookMd,
    fmt,
    areaTextStyle,
    taskAi,
    openPath,
    reloadDoc,
    flushSave,
    save,
    markDirty,
    updateButtons,
    renderCues,
    cueEl,
    ensureCueRendered,
    pushCueUndo,
    placeSubShots,
    renderSummary,
    toggleSummaryEdit,
    sumDelete,
    sumUndo,
    sumRedo,
    refollowActiveCue,
    renderAiTasks,
    renderDoubaoAccounts,
    renderTeacherSelect,
    renderLibrary,
    libNode,
    libReorder,
    siblings0,
    renameNode,
    applyLayout,
    loadSettings,
    saveSettings,
    refreshSettingsOnly,
    showSection,
    openSettings,
    useVersion,
    moveSumShot,
    openSumEditor,
    startCorrect,
    doClip,
    bookClip,
    bookSrcSource,
    doSummary,
    runReview,
    findNewTerms,
    openTerms,
    openTranscribe,
    openPipeline,
    liveView,
    openShotEdit,
    seClose,
    seTextBox,
    marksKey,
    frameUrl,
    systemPrint,
    askPdfPath,
    openSizeMenu,
    sizeAllShots,
    applyBg,
    bgAdd,
    renderBgBar,
    pollBg,
    loadMentors,
    openMentor,
    openRound,
    openDistill,
    switchView,
    ttsStart,
    ttsStop,
    showConfirm,
    showPrompt,
    openCommandPalette,
    openTaskCenter,
    setPane,
    stripTs,
    printDoc,
    printSummary,
    printSubs,
    loadLibrary,
    insideDir,
    sleep,
    closeMenus,
    savePrefs,
    cueAction,
    undo,
    findIndex,
    followCue,
    bgMenu,
    stepResult,
    startTranscribe,
    startTranslate,
    folderMenu,
    applyBookLayout,
    bookLayout,
    saveBookLayout,
    renderBook,
    bookLive,
    bookOrganize,
    bookOverview,
    syncBookFromDisk,
    setNoteMode,
    keepNotes,
    renderMentorMsgs,
    mentorAsk,
    answerHTML,
    markLabels,
    roundAction,
    roundAsk,
    roundNames,
    collectSettings,
    dbAccts,
    fillDbPickers,
    saveTeacher,
    teacherById,
    teacherFormDirty,
    setTermsFile,
    viewTermsFile,
    openTermsFile,
    setDocTeacher,
    findTerms: findNewTerms,
    isEditing,
    itemHTML
  });
  Object.defineProperty(window, "editingTeacher", {
    get: getEditingTeacher,
    set: setEditingTeacher,
    configurable: true
  });
  Object.defineProperty(window, "summaryEditing", {
    get: isSummaryEditing,
    configurable: true
  });
  (async function init() {
    await bridgeReady();
    try {
      await loadSettings();
    } catch (e) {
      fail(e);
    }
    showRecent($("#recentList"));
    loadLibrary();
    api("bg_list").then((r) => {
      applyBg(r.items, r.paused);
      if (S.bg.some((x) => x.status === "running") || S.bg.some((x) => x.status === "waiting") && !S.bgPaused) pollBg();
    }).catch(() => {
    });
    api("about").then((a) => {
      if (a.bundled) toast("已自动导入软件文件夹里附带的设置（建议删掉旧设置文件）。", { ms: 12e3 });
    }).catch(() => {
    });
    $("#stageMain").hidden = true;
    $("#empty").hidden = false;
    updateButtons();
    api("update_result").then(({ result: u }) => {
      if (u) toast(u.ok ? `已经更新到新版本 ${u.version}` : `${u.text}${u.detail ? "（" + u.detail + "）" : ""}`, { ms: 1e4, error: !u.ok });
    }).catch(() => {
    });
    const today = (/* @__PURE__ */ new Date()).toLocaleDateString("sv");
    if (S.settings && S.settings.update_auto !== false && S.settings.update_checked !== today) {
      setTimeout(() => checkUpdate(true), 8e3);
    }
  })();
})();
/*! Bundled license information:

dompurify/dist/purify.es.mjs:
  (*! @license DOMPurify 3.5.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.5.1/LICENSE *)
  (*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE *)
*/
