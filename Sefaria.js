    let currentLyricsJson = {
      title: "",
      lines: []
    };

    let selectedTropeType = "lower";
    let wordDetailsVisible = false;
    let paragraphMarkersVisible = false;
    let lastFetchedRef = "";
    let lastSefariaData = null;

    // Identifies how the text currently loaded into the editor was selected.
    // Pocket Torah text receives the -PT title convention; ordinary selector
    // and manual-reference retrieval do not.
    let currentTextSource = "standard";
    let currentPocketTorahTitle = "";

    // Audio-selection mode. Playback branching will be added in a later pass.
    // null = no audio selection, PT = Pocket Torah, HH = High Holiday catalog.
    window.PlayMode = window.PlayMode || null;

    const torahBooks = [
      {
        label: "Genesis / Bereishit",
        sefariaBook: "Genesis",
        chapters: [31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,33,26]
      },
      {
        label: "Exodus / Shemot",
        sefariaBook: "Exodus",
        chapters: [22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,37,30,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,38]
      },
      {
        label: "Leviticus / Vayikra",
        sefariaBook: "Leviticus",
        chapters: [17,16,17,35,26,23,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,46,34]
      },
      {
        label: "Numbers / Bamidbar",
        sefariaBook: "Numbers",
        chapters: [54,34,51,49,31,27,89,26,23,36,35,16,33,45,41,50,13,32,22,29,35,41,30,25,18,65,23,31,39,17,54,42,56,29,34,13]
      },
      {
        label: "Deuteronomy / Devarim",
        sefariaBook: "Deuteronomy",
        chapters: [46,37,29,49,33,25,26,20,29,22,32,31,19,29,23,22,20,22,21,20,23,30,25,22,19,19,26,69,28,20,30,52,29,12]
      }
    ];

    const bookSelect = document.getElementById("bookSelect");
    const chapterSelect = document.getElementById("chapterSelect");
    const startVerseSelect = document.getElementById("startVerseSelect");
    const endVerseSelect = document.getElementById("endVerseSelect");
    const generatedRefDisplay = document.getElementById("generatedRefDisplay");
    const titleInput = document.getElementById("titleInput");
    const lowerTropeBtn = document.getElementById("lowerTropeBtn");
    const upperTropeBtn = document.getElementById("upperTropeBtn");
    const dualTropeBtn = document.getElementById("dualTropeBtn");
    document.getElementById("fetchBtn").addEventListener("click", fetchSelectedTorahText);
    document.getElementById("manualFetchBtn").addEventListener("click", fetchManualRef);
    document.getElementById("refreshJsonBtn").addEventListener("click", rebuildJsonFromEditor);
    document.getElementById("copyJsonBtn").addEventListener("click", copyCurrentJson);
    const saveJsonBtn = document.getElementById("saveJsonBtn");
    if (saveJsonBtn) {
      saveJsonBtn.addEventListener("click", saveLyricsAndTropeJson);
    }
    document.getElementById("toggleTranslitBtn").addEventListener("click", toggleWordDetails);
    document.getElementById("toggleParagraphBtn").addEventListener("click", toggleParagraphMarkers);
    titleInput.addEventListener("input", rebuildJsonFromEditor);

    lowerTropeBtn.addEventListener("click", function () {
      setTropeSelection("lower");
      document.getElementById("status").textContent =
        "Trope type set to Lower / Tahton.";
    });

    upperTropeBtn.addEventListener("click", function () {
      setTropeSelection("upper");
      document.getElementById("status").textContent =
        "Trope type set to Upper / Elyon.";
    });

dualTropeBtn.addEventListener("click", function () {
  setTropeSelection("dual");
  document.getElementById("status").textContent =
    "Trope type set to Dual.";
});


    bookSelect.addEventListener("change", function () {
      populateChapterSelect();
      chapterSelect.value = "1";
      populateVerseSelects();
      startVerseSelect.value = "1";
      endVerseSelect.value = "1";
      updateGeneratedRefDisplay(true);
    });

    chapterSelect.addEventListener("change", function () {
      populateVerseSelects();
      startVerseSelect.value = "1";
      endVerseSelect.value = "1";
      updateGeneratedRefDisplay(true);
    });

    startVerseSelect.addEventListener("change", function () {
      endVerseSelect.value = startVerseSelect.value;
      updateGeneratedRefDisplay(true);
    });

    endVerseSelect.addEventListener("change", function () {
      keepEndVerseAtOrAfterStart();
      updateGeneratedRefDisplay(true);
    });

    window.addEventListener("load", function () {
      initializeSelectors();
      initializeOutputDocumentsModal();
    });

    function initializeSelectors() {
      bookSelect.innerHTML = "";
      torahBooks.forEach(function (book, index) {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = book.label;
        bookSelect.appendChild(option);
      });

      bookSelect.value = "0";
      populateChapterSelect();
      chapterSelect.value = "1";
      populateVerseSelects();
      startVerseSelect.value = "1";
      endVerseSelect.value = "1";
      updateGeneratedRefDisplay(true);
      titleInput.value = buildSelectedRef();
    }

    function populateChapterSelect() {
      const book = getSelectedBook();
      chapterSelect.innerHTML = "";

      book.chapters.forEach(function (_verseCount, index) {
        const chapterNumber = index + 1;
        const option = document.createElement("option");
        option.value = chapterNumber;
        option.textContent = chapterNumber;
        chapterSelect.appendChild(option);
      });
    }

    function populateVerseSelects() {
      const verseCount = getSelectedChapterVerseCount();
      const oldStart = parseInt(startVerseSelect.value || "1", 10);
      const oldEnd = parseInt(endVerseSelect.value || "1", 10);

      startVerseSelect.innerHTML = "";
      endVerseSelect.innerHTML = "";

      for (let i = 1; i <= verseCount; i++) {
        const startOption = document.createElement("option");
        startOption.value = i;
        startOption.textContent = i;
        startVerseSelect.appendChild(startOption);

        const endOption = document.createElement("option");
        endOption.value = i;
        endOption.textContent = i;
        endVerseSelect.appendChild(endOption);
      }

      startVerseSelect.value = Math.min(oldStart, verseCount);
      endVerseSelect.value = Math.min(Math.max(oldEnd, parseInt(startVerseSelect.value, 10)), verseCount);
    }

    function keepEndVerseAtOrAfterStart() {
      const start = parseInt(startVerseSelect.value, 10);
      const end = parseInt(endVerseSelect.value, 10);
      if (end < start) endVerseSelect.value = start;
    }

    function getSelectedBook() {
      return torahBooks[parseInt(bookSelect.value, 10)];
    }

    function getSelectedChapterVerseCount() {
      const book = getSelectedBook();
      const chapter = parseInt(chapterSelect.value, 10);
      return book.chapters[chapter - 1];
    }
function buildSelectedRef() {
  const book = getSelectedBook();
  const chapter = parseInt(chapterSelect.value, 10);
  const startVerse = parseInt(startVerseSelect.value, 10);
  const endVerse = parseInt(endVerseSelect.value, 10);

  if (startVerse === endVerse) {
    return book.sefariaBook + " " + chapter + ":" + startVerse;
  }

  return book.sefariaBook + " " + chapter + ":" + startVerse + "-" + endVerse;
}
function parseSimpleTorahRef(ref) {
  const match = ref.trim().match(/^(.+?)\s+(\d+):(\d+)(?:-(\d+))?$/);

  if (!match) return null;

  return {
    book: match[1],
    chapter: parseInt(match[2], 10),
    startVerse: parseInt(match[3], 10),
    endVerse: match[4] ? parseInt(match[4], 10) : parseInt(match[3], 10)
  };
}

function getPocketTorahBookCode(bookName) {
  const bookCodes = {
    Genesis: "GE", Exodus: "EX", Leviticus: "LE",
    Numbers: "NU", Deuteronomy: "DE"
  };
  return bookCodes[bookName] || "";
}

function buildPocketTorahLineName(bookName, chapter, verse) {
  const bookCode = getPocketTorahBookCode(bookName);
  if (!bookCode) {
    return String(chapter).padStart(2, "0") + ":" +
           String(verse).padStart(2, "0");
  }
  return bookCode + ":" +
         String(chapter).padStart(2, "0") + ":" +
         String(verse).padStart(2, "0");
}

function getDualTropeBounds(parsed) {
  if (!parsed) return null;

  if (parsed.book === "Exodus" && parsed.chapter === 20) {
    return { dualStart: 2, dualEnd: 14 };
  }

  if (parsed.book === "Deuteronomy" && parsed.chapter === 5) {
   return { dualStart: 6, dualEnd: 18 };
  }

  return null;
}

function isEntirelyInsideDualTropeDomain(parsed) {
  const bounds = getDualTropeBounds(parsed);
  if (!bounds) return false;

  return (
    parsed.startVerse >= bounds.dualStart &&
    parsed.endVerse <= bounds.dualEnd
  );
}

function isMixedTropeDomain(parsed) {
  const bounds = getDualTropeBounds(parsed);
  if (!bounds) return false;

  const overlapsDual =
    parsed.startVerse <= bounds.dualEnd &&
    parsed.endVerse >= bounds.dualStart;

  const entirelyInsideDual = isEntirelyInsideDualTropeDomain(parsed);
  const entirelyOutsideDual = !overlapsDual;

  return !entirelyInsideDual && !entirelyOutsideDual;
}

function isSpecialDualTropeRequest(parsed) {
  return isEntirelyInsideDualTropeDomain(parsed);
}

function setTropeSelection(tropeType) {
  if (tropeType === "upper") {
    selectedTropeType = "upper";
  } else if (tropeType === "dual") {
    selectedTropeType = "dual";
  } else {
    selectedTropeType = "lower";
  }

  lowerTropeBtn.classList.toggle("active", selectedTropeType === "lower");
  upperTropeBtn.classList.toggle("active", selectedTropeType === "upper");
  dualTropeBtn.classList.toggle("active", selectedTropeType === "dual");
}
function resetTropeSelectionToLower() {
  setTropeSelection("lower");
}

function updateTropeButtonVisibility(resetToLower) {
  const parsed = getCurrentSelectorParsedRef();
  const tropeControl = lowerTropeBtn.closest(".control-group");
  const showDualTropeButtons = isEntirelyInsideDualTropeDomain(parsed);

  if (showDualTropeButtons) {
    tropeControl.style.display = "flex";
    tropeControl.style.flexDirection = "column";

    /*
      Only reset Lower/Upper when the user changes the selected book/chapter/verse.
      Do not reset merely because the screen is refreshed or a fetch is started.
    */
    if (resetToLower) {
      resetTropeSelectionToLower();
    }
  } else {
    tropeControl.style.display = "none";
    resetTropeSelectionToLower();
  }
}

function updateGeneratedRefDisplay(resetToLower) {
  const ref = buildSelectedRef();

  generatedRefDisplay.textContent = ref;
  titleInput.value = ref;

  updateTropeButtonVisibility(resetToLower === true);
}

function getCurrentSelectorParsedRef() {
  const book = getSelectedBook();

  return {
    book: book.sefariaBook,
    chapter: parseInt(chapterSelect.value, 10),
    startVerse: parseInt(startVerseSelect.value, 10),
    endVerse: parseInt(endVerseSelect.value, 10)
  };
}

    function parseTorahRangeRef(ref) {
      const value = String(ref || "").trim();

      let match = value.match(/^(.+?)\s+(\d+):(\d+)-(\d+):(\d+)$/);
      if (match) {
        return {
          book: match[1],
          startChapter: parseInt(match[2], 10),
          startVerse: parseInt(match[3], 10),
          endChapter: parseInt(match[4], 10),
          endVerse: parseInt(match[5], 10)
        };
      }

      match = value.match(/^(.+?)\s+(\d+):(\d+)(?:-(\d+))?$/);
      if (!match) return null;

      return {
        book: match[1],
        startChapter: parseInt(match[2], 10),
        startVerse: parseInt(match[3], 10),
        endChapter: parseInt(match[2], 10),
        endVerse: match[4] ? parseInt(match[4], 10) : parseInt(match[3], 10)
      };
    }

    function findTorahBookByName(value) {
      const wanted = String(value || "").trim().toLowerCase();
      return torahBooks.find(function(book) {
        return book.sefariaBook.toLowerCase() === wanted ||
               book.label.toLowerCase() === wanted ||
               book.label.toLowerCase().startsWith(wanted + " /") ||
               book.label.toLowerCase().endsWith("/ " + wanted);
      }) || null;
    }

    function buildVerseLocationsForRef(ref, count) {
      const parsed = parseTorahRangeRef(ref);
      if (!parsed) return [];

      const book = findTorahBookByName(parsed.book);
      if (!book) return [];

      const locations = [];
      let chapter = parsed.startChapter;
      let verse = parsed.startVerse;

      while (locations.length < count && chapter <= parsed.endChapter) {
        locations.push({ chapter: chapter, verse: verse });

        if (chapter === parsed.endChapter && verse >= parsed.endVerse) break;

        const chapterLength = book.chapters[chapter - 1];
        if (!chapterLength) break;

        if (verse >= chapterLength) {
          chapter += 1;
          verse = 1;
        } else {
          verse += 1;
        }
      }

      return locations;
    }

    function getPocketTorahDisplayValue(id) {
      const element = document.getElementById(id);
      return element ? String(element.textContent || "").trim() : "";
    }

    function normalizePocketTorahBookName(value) {
      const raw = String(value || "").trim();
      const direct = findTorahBookByName(raw);
      if (direct) return direct.sefariaBook;

      const firstPart = raw.split("/")[0].trim();
      const byFirstPart = findTorahBookByName(firstPart);
      return byFirstPart ? byFirstPart.sefariaBook : raw;
    }

    function buildPocketTorahSefariaRefFromDisplays() {
      const book = normalizePocketTorahBookName(getPocketTorahDisplayValue("ptBookDisplay"));
      const startChapter = parseInt(getPocketTorahDisplayValue("ptStartChapterDisplay"), 10);
      const startVerse = parseInt(getPocketTorahDisplayValue("ptStartVerseDisplay"), 10);
      const endChapter = parseInt(getPocketTorahDisplayValue("ptEndChapterDisplay"), 10);
      const endVerse = parseInt(getPocketTorahDisplayValue("ptEndVerseDisplay"), 10);

      if (!book ||
          !Number.isInteger(startChapter) || !Number.isInteger(startVerse) ||
          !Number.isInteger(endChapter) || !Number.isInteger(endVerse)) {
        return "";
      }

      if (startChapter === endChapter) {
        if (startVerse === endVerse) {
          return book + " " + startChapter + ":" + startVerse;
        }
        return book + " " + startChapter + ":" + startVerse + "-" + endVerse;
      }

      return book + " " + startChapter + ":" + startVerse +
             "-" + endChapter + ":" + endVerse;
    }

    function getSelectedPocketTorahTitle() {
      const parshaSelect = document.getElementById("ptParshaSelect");
      if (!parshaSelect || parshaSelect.selectedIndex < 0) return "";

      const option = parshaSelect.options[parshaSelect.selectedIndex];
      const parshaName = option ? String(option.textContent || "").trim() : "";
      if (!parshaName || /^select parsha$/i.test(parshaName)) return "";

      const readingSelect = document.getElementById("ptReadingSelect");
      let readingName = "";
      if (readingSelect && readingSelect.selectedIndex >= 0) {
        const readingOption = readingSelect.options[readingSelect.selectedIndex];
        readingName = readingOption ? String(readingOption.textContent || "").trim() : "";
      }

      // Preserve the Pocket Torah naming context.  If the reading selector has
      // a meaningful value (Aliyah, Maftir, etc.), include it; otherwise the
      // parsha name alone is sufficient.  -PT is always the final title suffix.
      if (readingName &&
          !/^select/i.test(readingName) &&
          readingName.toLowerCase() !== parshaName.toLowerCase()) {
        return parshaName + "-" + readingName + "-PT";
      }

      return parshaName + "-PT";
    }

    function setLoadedTextSource(source, pocketTorahTitle) {
      currentTextSource =
        source === "PT" ? "PT" :
        source === "HH" ? "HH" :
        "standard";
      currentPocketTorahTitle =
        (currentTextSource === "PT" || currentTextSource === "HH")
          ? String(pocketTorahTitle || "").trim()
          : "";
    }

    function clearAudioSelectionState() {
      window.PlayMode = null;
      currentTextSource = "standard";
      currentPocketTorahTitle = "";
      currentLyricsJson = { title: "", lines: [] };
      lastFetchedRef = "";
      lastSefariaData = null;

      const lineEditor = document.getElementById("lineEditor");
      const jsonOutput = document.getElementById("jsonOutput");
      const sourceAttribution = document.getElementById("sourceAttribution");
      const status = document.getElementById("status");
      if (lineEditor) lineEditor.innerHTML = "";
      if (jsonOutput) jsonOutput.textContent = "{}";
      if (sourceAttribution) sourceAttribution.textContent = "";
      if (status) status.textContent = "";
    }


    async function loadPocketTorahHebrew(options) {
      const request = options || {};
      const book = String(request.book || "").trim();
      const startChapter = Number(request.startChapter);
      const startVerse = Number(request.startVerse);
      const endChapter = Number(request.endChapter);
      const endVerse = Number(request.endVerse);

      if (!book ||
          !Number.isInteger(startChapter) || !Number.isInteger(startVerse) ||
          !Number.isInteger(endChapter) || !Number.isInteger(endVerse)) {
        const status = document.getElementById("status");
        if (status) status.textContent = "Pocket Torah supplied an invalid Hebrew text range.";
        return false;
      }

      const ref =
        startChapter === endChapter
          ? (startVerse === endVerse
              ? book + " " + startChapter + ":" + startVerse
              : book + " " + startChapter + ":" + startVerse + "-" + endVerse)
          : book + " " + startChapter + ":" + startVerse +
            "-" + endChapter + ":" + endVerse;

      const sourceMode = request.sourceMode === "HH" ? "HH" : "PT";
      const suffix = sourceMode === "HH" ? "-HH" : "-PT";
      const suppliedTitle = String(request.jsonTitle || "").trim();
      const sourceTitle = suppliedTitle
        ? (new RegExp(suffix + "$", "i").test(suppliedTitle) ? suppliedTitle : suppliedTitle + suffix)
        : ((String(request.parshaName || "").trim() || ref) + suffix);

      window.PlayMode = sourceMode;
      setLoadedTextSource(sourceMode, sourceTitle);
      titleInput.value = sourceTitle;
      generatedRefDisplay.textContent = ref;

      return await fetchSefariaText(ref);
    }

    // Public bridge used by PT.js.  PT.js owns the Pocket Torah reading
    // selection/range; Sefaria.js owns retrieval, display, and JSON generation.
    window.SefariaPT = Object.assign(window.SefariaPT || {}, {
      loadPocketTorahHebrew: loadPocketTorahHebrew,
      clearAudioSelectionState: clearAudioSelectionState
    });

    async function fetchSelectedTorahText() {
      setLoadedTextSource("standard", "");
      updateGeneratedRefDisplay(false);
      titleInput.value = buildSelectedRef();
      await fetchSefariaText(buildSelectedRef());
    }

    async function fetchManualRef() {
      const manualRef = document.getElementById("manualRefInput").value.trim();
      if (!manualRef) {
        document.getElementById("status").textContent = "Enter a manual source reference first.";
        return;
      }
      setLoadedTextSource("standard", "");
      titleInput.value = manualRef;
      await fetchSefariaText(manualRef);
    }

 async function fetchSefariaText(ref) {
  const status = document.getElementById("status");
  const lineEditor = document.getElementById("lineEditor");
  const jsonOutput = document.getElementById("jsonOutput");
  const parsedRef = parseSimpleTorahRef(ref);

  if (parsedRef && isMixedTropeDomain(parsedRef)) {
    alert(
      "Please select a verse range exclusively within a single or dual trope range domain."
    );
    return false;
  }

  status.textContent = "Fetching from Sefaria...";
  lineEditor.innerHTML = "";
  jsonOutput.textContent = "{}";

  try {
    const url = buildSefariaUrl(ref);

    console.log("FETCH URL:", url);
    status.textContent = "Fetching: " + url;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Sefaria returned HTTP " + response.status);
    }

    const data = await response.json();

if (
  parsedRef &&
  isSpecialDualTropeRequest(parsedRef) &&
  (selectedTropeType === "upper" || selectedTropeType === "lower")
) {
  const sourceVersion = findHebrewVersion(data);

  if (data.text !== undefined) {
    data.text = flattenSefariaText(data.text)
      .map(replaceColonWithSofPasuq);
  } else if (sourceVersion && sourceVersion.text !== undefined) {
    sourceVersion.text = flattenSefariaText(sourceVersion.text)
      .map(replaceColonWithSofPasuq);
  }
}

const textMessage =
  "No Hebrew text was returned by Sefaria for this request. " +
  "This usually means the selected version is not available for the requested reference.";

if (responseHasNoText(data)) {
  alert(textMessage);
  status.textContent = textMessage;
  lineEditor.innerHTML = "";
  jsonOutput.textContent = "{}";
  return false;
}

    if (parsedRef && isSpecialDualTropeRequest(parsedRef)) {
      restrictSpecialLowerDualTropeResponseToRequestedRange(data, parsedRef, ref);
    }

    lastFetchedRef = ref;
    lastSefariaData = data;
    updateSourceAttribution(data, ref);
    console.log("Final Sefaria URL:", url);
    console.log("Sefaria response:", data);

    /*
      Both Lower / Tahton and Upper / Elyon should now use the v3 parser.

      Upper / Elyon is no longer using the old legacy /api/texts endpoint.
      The confirmed Elyon response has Hebrew in the v3-style response,
      not in data.he.
    */
    const lines = normalizeSefariaToEditorLines(ref, data);

    renderEditorLines(lines);
    rebuildJsonFromEditor();

status.textContent =
  "Loaded " +
  ref +
  " as " +
  lines.length +
  " line(s). " +
  getTropeStatusText(parsedRef);
    return true;
  } catch (err) {
    console.error(err);
    status.textContent = "Load failed: " + err.message;
    return false;
  }
}

/*
const specialBaseUrl =
      "https://www.sefaria.org/api/v3/texts/" +
      encodeURIComponent(chapterRef);
*/
function getTropeStatusText(parsedRef) {
  if (parsedRef && isSpecialDualTropeRequest(parsedRef)) {
    if (selectedTropeType === "upper") {
      return "Using special Upper / Elyon Decalogue source.";
    }

    if (selectedTropeType === "dual") {
      return "Using standard Dual Decalogue source.";
    }

    return "Using special Lower / Tahton Decalogue source.";
  }

  return "Using standard source.";
}
function buildSefariaUrl(ref) {
  const parsed = parseSimpleTorahRef(ref);

  /*
    Special handling only for the Exodus 20 dual-trope section.
    All three choices (Upper / Lower / Dual) now fetch the chapter
    and post-process the requested verse range.
  */
  if (parsed && isEntirelyInsideDualTropeDomain(parsed)) {

    const chapterRef = parsed.book + " " + parsed.chapter;

    const baseUrl =
      "https://www.sefaria.org/api/v3/texts/" +
      encodeURIComponent(chapterRef);

    const params = new URLSearchParams();
    params.set("return_format", "text_only");

    if (selectedTropeType === "upper") {

      params.set(
        "version",
        "hebrew|Wikisource -- Upper Accents"
      );

    } else if (selectedTropeType === "lower") {

      params.set(
        "version",
        "hebrew|Wikisource_--_Lower_Accents"
      );

      /*
        Later we may change the version string to the
        canonical "Wikisource -- Lower Accents"
        after Sefaria confirms the preferred form.
      */

    }
    /*
      Dual uses the standard Sefaria source,
      so no version parameter is added.
    */

    return baseUrl + "?" + params.toString();
  }

  /*
    All non-Decalogue requests continue exactly
    as before.
  */
  const encodedRef = encodeURIComponent(ref);
  const baseUrl =
    "https://www.sefaria.org/api/v3/texts/" +
    encodedRef;

  const params = new URLSearchParams();
  params.set("return_format", "text_only");

  if (selectedTropeType === "upper") {
    params.set(
      "version",
      "hebrew|Wikisource -- Upper Accents"
    );
  }

  return baseUrl + "?" + params.toString();
}

function restrictSpecialLowerDualTropeResponseToRequestedRange(data, parsed, requestedRef) {
  const bounds = getDualTropeBounds(parsed);
  if (!bounds) return;

  const sourceVersion = findHebrewVersion(data);

  const rawText =
    data && data.text !== undefined
      ? data.text
      : (sourceVersion && sourceVersion.text !== undefined ? sourceVersion.text : []);

  const textArray = flattenSefariaText(rawText);
console.log("textArray length =", textArray.length);
console.log(textArray);
/*
const firstIndex = parsed.startVerse - bounds.dualStart + 1;
const lastIndex = parsed.endVerse - bounds.dualStart + 1;
const selectedText = textArray.slice(firstIndex, lastIndex + 1);
*/
const firstIndex = parsed.startVerse - 1;
const lastIndex = parsed.endVerse - 1;
const selectedText = textArray.slice(firstIndex, lastIndex + 1);

  if (data && data.text !== undefined) {
    data.text = selectedText;
  } else if (sourceVersion) {
    sourceVersion.text = selectedText;
  }

  data.ref = requestedRef;
}

// Cantillation-source sanity check.  This is diagnostic only: it never
// changes the Hebrew returned by Sefaria or the Hebrew stored in Lyrics JSON.
// Marks in U+0591-U+05AF that are not in our accepted Torah trope set taint
// the line so it can be reviewed without interrupting the normal workflow.
const STANDARD_TORAH_TROPE_MARKS = new Set([
  "\u0591", "\u0592", "\u0593", "\u0594", "\u0595", "\u0596", "\u0597",
  "\u0599", "\u059A", "\u059B", "\u059C", "\u059E", "\u059F",
  "\u05A0", "\u05A1", "\u05A3", "\u05A4", "\u05A5", "\u05A6", "\u05A7",
  "\u05A8", "\u05A9", "\u05AA", "\u05AE"
]);

const UNUSUAL_TROPE_UNICODE_NAMES = {
  "\u0598": "TSINNORIT",
  "\u059D": "GERESH MUQDAM",
  "\u05AB": "OLE",
  "\u05AC": "ILUY",
  "\u05AD": "DEHI",
  "\u05AF": "MASORA CIRCLE"
};

function reviewSefariaTropeUnicode(hebrewText, lineName) {
  const anomalies = [];
  const seen = new Set();
  const source = String(hebrewText || "").normalize("NFD");

  // First-level Unicode review: unexpected cantillation code points.
  Array.from(source).forEach(function(char) {
    const cp = char.codePointAt(0);
    if (cp < 0x0591 || cp > 0x05AF) return;
    if (STANDARD_TORAH_TROPE_MARKS.has(char)) return;

    const key = char + ":" + cp;
    if (seen.has(key)) return;
    seen.add(key);

    const unicodeName = UNUSUAL_TROPE_UNICODE_NAMES[char] || "UNRECOGNIZED HEBREW ACCENT";
    const code = "U+" + cp.toString(16).toUpperCase().padStart(4, "0");
    anomalies.push({ char: char, name: unicodeName, code: code });
    console.warn(
      "TAINTED " + (lineName || "line") +
      " — unusual trope " + unicodeName + " (" + code + ") recovered from Sefaria"
    );
  });


  return anomalies;
}

function normalizeSefariaToEditorLines(requestedRef, data) {
  const sourceVersion = findHebrewVersion(data);

  let rawText = [];

  if (sourceVersion && sourceVersion.text !== undefined) {
    rawText = sourceVersion.text;
  } else if (data && data.text !== undefined) {
    rawText = data.text;
  }

  const textArray = flattenSefariaText(rawText);

  const cleanTextArray = textArray.map(cleanSefariaHebrewText);
  console.log(cleanTextArray);

  const rangeRef = parseTorahRangeRef(requestedRef);
  const verseLocations = buildVerseLocationsForRef(requestedRef, cleanTextArray.length);
  const startVerse = getStartVerseNumber(data.ref || requestedRef);

  return cleanTextArray.map(function (cleanHebrew, index) {
    const tokens = extractHebrewWordTokens(cleanHebrew);
    const location = verseLocations[index] || null;
    const sourceVerseNumber = location
      ? location.verse
      : (startVerse === null ? index + 1 : startVerse + index);
    const sourceChapter = location
      ? location.chapter
      : (rangeRef ? rangeRef.startChapter : null);
    const sourceBook = rangeRef ? rangeRef.book : "";
    const lineName =
      sourceChapter === null
        ? String(sourceVerseNumber).padStart(2, "0")
        : buildPocketTorahLineName(sourceBook, sourceChapter, sourceVerseNumber);
    const tropeAnomalies = reviewSefariaTropeUnicode(cleanHebrew, lineName);

    return {
      line: index + 1,
      lineName: lineName,
      sourceVerseNumber: sourceVerseNumber,
      displayHebrew: cleanHebrew,
      tainted: tropeAnomalies.length > 0,
      tropeAnomalies: tropeAnomalies,
      words: tokens.map(function (hebrewWord) {
        return {
          hebrew: hebrewWord,
          translit: roughTransliterateHebrew(hebrewWord)
        };
      })
    };
  });
}

function flattenSefariaText(rawText) {
  if (rawText === null || rawText === undefined) {
    return [];
  }

  if (typeof rawText === "string") {
    return [rawText];
  }

  if (!Array.isArray(rawText)) {
    return [String(rawText)];
  }

  const result = [];

  rawText.forEach(function (item) {
    if (Array.isArray(item)) {
      flattenSefariaText(item).forEach(function (subItem) {
        result.push(subItem);
      });
    } else if (item !== null && item !== undefined) {
      result.push(String(item));
    }
  });

  return result;
}

    function normalizeLegacySefariaResponse(requestedRef, data) {
      /*
        Legacy endpoint shape:
          data.he contains the Hebrew text array/string.

        This path is used for Upper / Elyon while testing
          version=Torah Cantillation.
      */
      const rawText = data && data.he ? data.he : [];
      const textArray = Array.isArray(rawText) ? rawText : [rawText];
      const cleanTextArray = textArray.map(cleanSefariaHebrewText);
      const startVerse = getStartVerseNumber(data.ref || requestedRef);

      return cleanTextArray.map(function (cleanHebrew, index) {
        const verseNumber = startVerse === null ? index + 1 : startVerse + index;
        const tokens = extractHebrewWordTokens(cleanHebrew);

        return {
          line: index + 1,
          sourceVerseNumber: verseNumber,
          displayHebrew: cleanHebrew,
          words: tokens.map(function (hebrewWord) {
            return {
              hebrew: hebrewWord,
              translit: roughTransliterateHebrew(hebrewWord)
            };
          })
        };
      });
    }

    function findHebrewVersion(data) {
      if (!data || !Array.isArray(data.versions)) return null;
      return data.versions.find(function (version) {
        return version.language === "he" || version.language === "hebrew";
      }) || data.versions[0] || null;
    }

    // Site-wide Hebrew letter representation for Sefaria-derived text.
    // Keep only the four approved atomic presentation forms; decompose all
    // other Hebrew presentation forms without changing ordinary vowels,
    // Meteg/Silluq, cantillation, or punctuation.
    const ALLOWED_HEBREW_PRESENTATION_FORMS = new Set([
      "\uFB2A", // Shin with shin dot
      "\uFB2B", // Sin with sin dot
      "\uFB4B", // Vav with holam (holam male)
      "\uFB35"  // Vav with dagesh (shuruk)
    ]);

    function normalizeSefariaHebrewLetters(value) {
      // Normalize the imported source ONCE, before it is used by the editor,
      // Lyrics JSON, Trope processing, screen display, or document exports.
      // Never use whole-string NFC/NFKC here: they would undo our four
      // approved atomic Hebrew presentation forms.
      const expanded = Array.from(String(value || "")).map(function (ch) {
        const cp = ch.codePointAt(0);
        return cp >= 0xFB1D && cp <= 0xFB4F &&
          !ALLOWED_HEBREW_PRESENTATION_FORMS.has(ch)
          ? ch.normalize("NFKD") : ch;
      }).join("");

      // A cluster consists of one base consonant (ordinary or approved
      // presentation form) and all its following Hebrew combining marks.
      // Reorder those marks canonically without changing their ownership.
      // Preserve any unexpected leading marks without inventing a base.
      const isBase = ch => /[\u05D0-\u05EA\uFB2A\uFB2B\uFB35\uFB4B]/u.test(ch);
      const isMark = ch => /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/u.test(ch);
      const output = [];
      let base = "", marks = "";
      function flush() {
        if (!base && !marks) return;
        // NFD on marks alone performs canonical mark reordering while
        // retaining our chosen atomic base letter.
        marks = marks.normalize("NFD");
        if (base === "\u05E9") {
          if (marks.includes("\u05C1")) {
            base = "\uFB2A";
            marks = marks.replace("\u05C1", "");
          } else if (marks.includes("\u05C2")) {
            base = "\uFB2B";
            marks = marks.replace("\u05C2", "");
          }
        } else if (base === "\u05D5") {
          // Holam haser for consonantal vav (U+05BA) is NOT holam male.
          // A source U+05B9 on vav denotes the holam-male encoding;
          // source U+05BC on vav denotes the shuruk encoding.
          if (marks.includes("\u05B9")) {
            base = "\uFB4B";
            marks = marks.replace("\u05B9", "");
          } else if (marks.includes("\u05BC")) {
            base = "\uFB35";
            marks = marks.replace("\u05BC", "");
          }
        }
        output.push(base + marks.normalize("NFD"));
        base = "";
        marks = "";
      }
      for (const ch of expanded) {
        if (isBase(ch)) {
          flush();
          base = ch;
        } else if (isMark(ch)) {
          marks += ch;
        } else {
          flush();
          output.push(ch);
        }
      }
      flush();
      return output.join("");
    }

    function cleanSefariaHebrewText(rawValue) {
      let text = stripHtml(rawValue || "");

      /*
        Sefaria Tanakh text may include paragraph markers such as:
          {s}, {p}, {ס}, {פ}

        These indicate closed/open paragraph breaks in the masoretic layout.
        They are not Torah words and should not become JSON transliteration objects.

        For the Hebrew source-line display, this temporary flag controls whether
        they are shown visibly or removed.
      */
      if (paragraphMarkersVisible) {
  text = text.replace(/\{ס\}/g, "  [ס]  ");
  text = text.replace(/\{פ\}/g, "  [פ]  ");
  text = text.replace(/\{s\}/gi, "  [s]  ");
  text = text.replace(/\{p\}/gi, "  [p]  ");

  text = text.replace(/\(ס\)/g, "  [ס]  ");
  text = text.replace(/\(פ\)/g, "  [פ]  ");
  text = text.replace(/\(s\)/gi, "  [s]  ");
  text = text.replace(/\(p\)/gi, "  [p]  ");

  text = text.replace(/\{[^}]*\}/g, " ");
} else {
  text = text.replace(/\{[^}]*\}/g, " ");
  text = text.replace(/\([ספsp]\)/gi, " ");
}

      /*
        Normalize whitespace but keep internal Hebrew punctuation such as maqaf.
        Maqaf U+05BE belongs between connected Hebrew words and should remain
        inside a Hebrew token, e.g. בְּכָל־לְבָבְךָ.
      */
      text = text.replace(/\s+/g, " ").trim();

      return normalizeSefariaHebrewLetters(text);
    }

    function extractHebrewWordTokens(cleanHebrew) {
      /*
        We do NOT split merely on every non-letter mark because vowels and trope marks
        are combining marks that belong with the base Hebrew letters.

        A true token must contain a Hebrew base letter or an approved presentation form.

        We preserve:
          - Hebrew letters and the four approved presentation forms
          - niqqud and trope marks U+0591-U+05C7
          - maqaf U+05BE between Hebrew words

        We ignore as separate JSON word objects:
         - sof pasuk punctuation U+05C3 when standalone
          - Latin paragraph markers already removed
          - ordinary punctuation
      */

   const allowedInsideToken = /[\u0591-\u05C7\u05D0-\u05EA\uFB2A\uFB2B\uFB35\uFB4B]/;
  const hasHebrewLetter = /[\u05D0-\u05EA\uFB2A\uFB2B\uFB35\uFB4B]/;
  const isPasikOnly = /^\u05C0+$/;

  const roughParts = cleanHebrew.split(/\s+/).filter(Boolean);
  const tokens = [];

  roughParts.forEach(function (part) {
    if (/^\[[^\]]+\]$/.test(part)) return;

    let token = part;

   // token = token.replace(/\u05C3+$/g, "");
    token = trimNonHebrewEdges(token);

    if (!token) return;

    /*
      If pasik appears as its own separated item, attach it to the prior Hebrew word.
      This preserves Munach-l'garmeih-style markings in the JSON Hebrew string.
    */
    if (isPasikOnly.test(token)) {
      if (tokens.length > 0 && !tokens[tokens.length - 1].includes("\u05C0")) {
        tokens[tokens.length - 1] += "\u05C0";
      }
      return;
    }

    if (!hasHebrewLetter.test(token)) return;

    token = Array.from(token).filter(function (char) {
      return allowedInsideToken.test(char);
    }).join("");

    token = token.replace(/^\u05BE+|\u05BE+$/g, "");

    if (token && hasHebrewLetter.test(token)) {
      token = token
        .replace(/\u05AD/g, "\u0596") // Dehi -> Tipchah
        .replace(/\u059D/g, "\u059C") // Geresh Muqdam -> Geresh
        .replace(/\u0598/g, "\u05AE"); // Tsinnorit -> Zarka
      token = normalizeSefariaHebrewLetters(token);
      tokens.push(token);
    }

  });

  return tokens;
}

    function trimNonHebrewEdges(value) {
      let chars = Array.from(value);

      while (chars.length && !isHebrewTokenChar(chars[0])) {
        chars.shift();
      }

      while (chars.length && !isHebrewTokenChar(chars[chars.length - 1])) {
        chars.pop();
      }

      return chars.join("");
    }

    function isHebrewTokenChar(char) {
      return /[\u0591-\u05C7\u05D0-\u05EA\uFB2A\uFB2B\uFB35\uFB4B]/.test(char);
    }

    function renderEditorLines(lines) {
      const lineEditor = document.getElementById("lineEditor");
      lineEditor.innerHTML = "";

      lines.forEach(function (lineData) {
        const panel = document.createElement("div");
        panel.className = "line-panel";
        panel.dataset.line = String(lineData.line);
        panel.dataset.lineName = lineData.lineName || "";

        const title = document.createElement("div");
        title.className = "line-title";
        title.textContent =
  "Line " +
  lineData.lineName +
  " (Verse " +
  lineData.sourceVerseNumber +
  ")";

        const sourceHebrew = document.createElement("div");
        sourceHebrew.className = "source-hebrew";
        sourceHebrew.textContent = lineData.displayHebrew;
        if (lineData.tainted) {
          sourceHebrew.style.color = "darkred";
          sourceHebrew.dataset.tainted = "true";
        }

        const note = document.createElement("div");
        note.className = "small-note";
        if (!wordDetailsVisible) {
          note.classList.add("details-hidden");
        }
        note.textContent = "The source line above may show maqaf/punctuation. The editable rows below are only the JSON word objects.";

        panel.appendChild(title);
        panel.appendChild(sourceHebrew);
        panel.appendChild(note);

        lineData.words.forEach(function (wordData, index) {
          const row = document.createElement("div");
          row.className = "word-grid";
          if (!wordDetailsVisible) {
            row.classList.add("details-hidden");
          }
          row.dataset.wordIndex = String(index + 1);

          const hebrew = document.createElement("div");
          hebrew.className = "word-hebrew";
          hebrew.textContent = wordData.hebrew;

          const translit = document.createElement("input");
          translit.className = "word-translit";
          translit.type = "text";
          translit.value = wordData.translit || "";
          translit.addEventListener("input", rebuildJsonFromEditor);

          row.appendChild(hebrew);
          row.appendChild(translit);
          panel.appendChild(row);
        });

        lineEditor.appendChild(panel);
      });
     buildDownloadDocument(lines);
    }

    function rebuildJsonFromEditor() {
      const panels = Array.from(document.querySelectorAll(".line-panel"));
      const lines = panels.map(function (panel, panelIndex) {
        const wordRows = Array.from(panel.querySelectorAll(".word-grid"));

        return {
          lineName: panel.dataset.lineName,
          words: wordRows.map(function (row) {
            const hebrew = row.querySelector(".word-hebrew").textContent;
            const translit = row.querySelector(".word-translit").value;

            return {
              hebrew: hebrew,
              translit: translit
            };
          })
        };
      });

      let jsonTitle = titleInput.value.trim() || buildSelectedRef();

      if (currentTextSource === "PT") {
        if (currentPocketTorahTitle) {
          jsonTitle = currentPocketTorahTitle;
        }
        if (!/-PT$/i.test(jsonTitle)) {
          jsonTitle += "-PT";
        }
        titleInput.value = jsonTitle;
      }

      currentLyricsJson = {
        title: jsonTitle,
        lines: lines
      };

      document.getElementById("jsonOutput").textContent =
        JSON.stringify(currentLyricsJson, null, 2);
    }

    function stripHtml(value) {
      const temp = document.createElement("div");
      temp.innerHTML = value;
      return temp.textContent || temp.innerText || "";
    }

    function getStartVerseNumber(ref) {
      const match = ref.match(/\d+:(\d+)/);
      return match ? parseInt(match[1], 10) : null;
    }

    function roughTransliterateHebrew(hebrew) {
      /*
        This is still only a placeholder for testing.
        It gives every real Hebrew word a visible editable transliteration.
        The real AI-generated or manually corrected value can replace it later.
      */

      const normalized = hebrew.normalize("NFKD");

      // Special handling for forms of the Divine Name.
      if (containsTetragrammaton(normalized)) {
        return "Adonai";
      }

      const consonantsOnly = normalized
        .replace(/[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/g, "")
        .replace(/\u05BE/g, "-")
        .replace(/\u05C0/g, "")
        .replace(/\u05C3/g, "");

      const map = {
        "א": "'", "ב": "v", "ג": "g", "ד": "d", "ה": "h", "ו": "v", "ז": "z",
        "ח": "ch", "ט": "t", "י": "y", "כ": "ch", "ך": "ch", "ל": "l",
        "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "ע": "'",
        "פ": "f", "ף": "f", "צ": "tz", "ץ": "tz", "ק": "k", "ר": "r",
        "ש": "sh", "ת": "t"
      };

      return Array.from(consonantsOnly).map(function (char) {
        return map[char] || char;
      }).join("").replace(/\s+/g, " ").trim();
    }

    function containsTetragrammaton(value) {
      /*
        Match yod-heh-vav-heh with optional vowels/trope marks after each letter.
      */
      return /\u05D9[\u0591-\u05C7]*\u05D4[\u0591-\u05C7]*\u05D5[\u0591-\u05C7]*\u05D4/.test(value);
    }

    function toggleWordDetails() {
      wordDetailsVisible = !wordDetailsVisible;

      /*
        Hide/show everything derived from the returned Hebrew source line:
          - note text
          - per-word Hebrew boxes
          - transliteration input boxes

        The actual returned Hebrew line remains visible.
      */
      document.querySelectorAll(".word-grid, .small-note").forEach(function (element) {
        element.classList.toggle("details-hidden", !wordDetailsVisible);
      });

      document.getElementById("toggleTranslitBtn").textContent =
        wordDetailsVisible ? "Hide Word Details" : "Show Word Details";
    }

   function toggleParagraphMarkers() {
  paragraphMarkersVisible = !paragraphMarkersVisible;

  document.getElementById("toggleParagraphBtn").textContent =
    paragraphMarkersVisible ? "Hide Paragraphs" : "Show Paragraphs";

  if (lastFetchedRef && lastSefariaData) {
    const lines = normalizeSefariaToEditorLines(lastFetchedRef, lastSefariaData);

    renderEditorLines(lines);
    rebuildJsonFromEditor();
  }
}

    async function copyCurrentJson() {
      const status = document.getElementById("status");
      rebuildJsonFromEditor();

      try {
        await navigator.clipboard.writeText(JSON.stringify(currentLyricsJson, null, 2));
        status.textContent = "Lyrics JSON copied to clipboard.";
      } catch (err) {
        status.textContent = "Copy failed. You can manually copy from the JSON box.";
      }
    }



    /* =========================================================
       TROPE JSON EXPORT
       Derived only when Save JSON is requested.  The source Hebrew
       displayed in .source-hebrew is used so punctuation such as
       paseq (U+05C0), which is not a Lyrics word object, is retained.
       ========================================================= */

    const TROPE_MARK_NAMES = {
      "\u0591": "EtNachTah",
      "\u0592": "Segol",
      "\u0593": "Shalshelet",
      "\u0594": "Katon",
      "\u0595": "ZakefGadol",
      "\u0596": "Tipchah",
      "\u0597": "Rvi'i",
      "\u0599": "PashTa",
      "\u059A": "Y'tiv",
      "\u059B": "Tvir",
      "\u059C": "Geresh",
      "\u059E": "Gershayim",
      "\u059F": "Karne-farah",
      "\u05A0": "T'LishaGadola",
      "\u05A1": "Pazer",
      "\u05A3": "Munach",
      "\u05A4": "Mapach",
      "\u05A5": "Merchah",
      "\u05A6": "MerchahK'fulah",
      "\u05A7": "Darga",
      "\u05A8": "Kadma",
      "\u05A9": "T'LishaK'tanah",
      "\u05AA": "YareachBenYomo",
      "\u05AE": "Zarka",
      "\u05C3": "SofPaSuk"
    };

    // Explicit musical recovery for a known Sefaria source anomaly.
    // The Hebrew source itself is NOT changed; this affects trope analysis only.
   const TROPE_ANALYSIS_RECOVERIES = {
  "\u05AD": { targetMark: "\u0596", name: "Tipchah", recoveredFrom: "Dehi" },
  "\u059D": { targetMark: "\u059C", name: "Geresh",  recoveredFrom: "Geresh Muqdam" },
  "\u0598": { targetMark: "\u05AE", name: "Zarka",   recoveredFrom: "Tsinnorit" }
};


    /*
      Word-based trope extraction pipeline
      ------------------------------------
      1. Split the exact Sefaria source into analysis words.
      2. Read every trope Unicode found in each word, in source order.
      3. Resolve only word-local positional duplicates/special cases.
      4. Flatten the word results into a literal line trope list.
      5. Apply TropePlayer playback-combination rules to that list.

      This deliberately separates source extraction from playback naming.
    */

    // These Unicode marks may be written twice in one analysis word as a
    // positional copy of the same musical event.  Different trope marks in
    // the same word are NEVER removed merely because the word has >1 mark.
    const SAME_MARK_POSITIONAL_DUPLICATES = new Set([
      "\u0592", // Segol
      "\u0599", // PashTa
      "\u05AE", // Zarka
      "\u05A0", // T'LishaGadola
      "\u05A8", // Kadma
      "\u05A9"  // T'LishaK'tanah
    ]);

    function buildTropeAnalysisWords(sourceHebrew) {
      const chars = Array.from(String(sourceHebrew || "").normalize("NFD"));
      const words = [];
      let current = "";

      function pushCurrent() {
        if (current.length) {
          words.push(current);
          current = "";
        }
      }

      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];

        if (!/\s/.test(ch)) {
          current += ch;
          continue;
        }

        // A space immediately before paseq belongs to the preceding analysis
        // word, as does the paseq itself.  The whitespace AFTER the paseq is
        // the boundary.  Example: "word <space>׀ <space>next".
        let j = i;
        while (j < chars.length && /\s/.test(chars[j])) j++;

        if (j < chars.length && chars[j] === "\u05C0") {
          current += chars.slice(i, j).join("");
          current += chars[j];
          i = j;
          continue;
        }

        // Ordinary whitespace is a word boundary.  Maqaf and punctuation are
        // not whitespace, so they remain inside the analysis word naturally.
        pushCurrent();
      }

      pushCurrent();
      return words;
    }

    function collectLiteralTropeEventsForWord(wordText, wordIndex) {
      const chars = Array.from(String(wordText || "").normalize("NFD"));
      const events = [];

      for (let i = 0; i < chars.length; i++) {
        const mark = chars[i];
        const recovery = TROPE_ANALYSIS_RECOVERIES[mark] || null;

        // The returned Unicode value is definitive for PashTa/Kadma.
        // U+0599 remains PashTa whether or not a postpositive duplicate is
        // present; U+05A8 remains Kadma.  Only explicit recovery-table
        // anomalies (currently Dehi -> Tipchah) are rewritten for playback.
        let analysisMark = mark;
        let name = TROPE_MARK_NAMES[mark] || (recovery ? recovery.name : null);
        let recoveredFrom = recovery ? recovery.recoveredFrom : null;

       if (recovery) {
         analysisMark = recovery.targetMark;
         }


        if (!name) continue;

        events.push({
          mark: analysisMark,
          sourceMark: mark,
          name: name,
          recoveredFrom: recoveredFrom,
          charIndex: i,
          wordIndex: wordIndex
        });
      }

      return collapseWordLocalPositionalDuplicates(events);
    }

    function collapseWordLocalPositionalDuplicates(events) {
      if (events.length < 2) return events;

      const result = [];
      const seenSameMark = new Set();

      for (const event of events) {
        // Only a repeated occurrence of the SAME designated positional mark
        // is collapsed here.  Two different marks in one word are preserved.
        if (SAME_MARK_POSITIONAL_DUPLICATES.has(event.mark)) {
          if (seenSameMark.has(event.mark)) continue;
          seenSameMark.add(event.mark);
        }
        result.push(event);
      }

      /*
        PashTa is postpositive.  Some Sefaria/Masoretic encodings can contain
        an accent-position Kadma (U+05A8) plus the postpositive PashTa
        (U+0599) in the SAME analysis word.  They describe one PashTa event,
        not Kadma followed by PashTa.  Word locality is essential: a Kadma in
        another word remains a real Kadma.
      */
      const hasPashTa = result.some(e => e.mark === "\u0599");
      if (hasPashTa) {
        const withoutKadmaCopy = result.filter(e => e.mark !== "\u05A8");
        if (withoutKadmaCopy.length !== result.length) return withoutKadmaCopy;
      }

      return result;
    }

    function analyzeTropeWord(wordText, wordIndex) {
      const events = collectLiteralTropeEventsForWord(wordText, wordIndex);
      const hasPaseq = String(wordText || "").includes("\u05C0");
      const paseqPosition = Array.from(String(wordText || "").normalize("NFD")).indexOf("\u05C0");
      events.forEach(function(event) {
        event.hasFollowingPaseq = paseqPosition >= 0 && event.charIndex < paseqPosition;
      });

      // Preserve the literal Munach event here.  The L'garmeih designation
      // requires following context and is resolved during playback combination.
      // Paseq remains in the Hebrew word regardless of that designation.

      return {
        wordIndex: wordIndex,
        text: wordText,
        hasPaseq: hasPaseq,
        hasMaqaf: String(wordText || "").includes("\u05BE"),
        events: events
      };
    }

    function extractLiteralTropeLine(sourceHebrew) {
      const words = buildTropeAnalysisWords(sourceHebrew);
      const wordAnalysis = words.map(function(wordText, index) {
        return analyzeTropeWord(wordText, index);
      });

      const events = [];
      wordAnalysis.forEach(function(word) {
        word.events.forEach(function(event) {
          events.push(event);
        });
      });

      return {
        words: wordAnalysis,
        events: events
      };
    }

    function applyTropePlaybackCombinations(events) {
      const result = [];

      for (let i = 0; i < events.length; i++) {
        const current = events[i];
        const next = events[i + 1] || null;

        // L'garmeih requires exactly the local trope progression
        // Munach + paseq + Munach + Rvi'i.  The paseq must occur after
        // the first Munach in its source word; the following two marks
        // must be on subsequent words.  Otherwise leave the Munach literal.
        const following = events[i + 2] || null;
        if (current.mark === "\u05A3" && current.hasFollowingPaseq === true &&
            next && next.mark === "\u05A3" &&
            following && following.mark === "\u0597" &&
            next.wordIndex > current.wordIndex &&
            following.wordIndex > next.wordIndex) {
          result.push("Munach-L'garmeih");
          // Leave the following Munach + Rvi'i to the established
          // Munach-Rvi'i combination on the next iteration.
          continue;
        }

        // U+059C is Geresh alone.  Kadma immediately followed by that source
        // mark is the V'azlah use and becomes one TropePlayer playback item.
        if (current.mark === "\u05A8" && next && next.mark === "\u059C") {
          result.push("Kadma-V'azlah");
          i++;
          continue;
        }

        if (current.mark === "\u05A3" && next && next.mark === "\u0594") {
          result.push("Munach-Katon");
          i++;
          continue;
        }

        if (current.mark === "\u05A3" && next && next.mark === "\u0597") {
          result.push("Munach-Rvi'i");
          i++;
          continue;
        }

        result.push(current.name);
      }

      return applySofAliyahEnding(result);
    }

    function applySofAliyahEnding(names) {
      const result = names.slice();

      // Match longest cadence first.  These substitutions apply only at the
      // END of a trope line and produce the TropePlayer combined WAV name.
      const endings = [
        { pattern: ["Merchah", "Tipchah", "Merchah", "SofPaSuk"], name: "SofAliyah" },
        { pattern: ["Merchah", "Tipchah", "SofPaSuk"], name: "SofAliyah2" },
        { pattern: ["Tipchah", "SofPaSuk"], name: "SofAliyah3" }
      ];

      for (const ending of endings) {
        if (result.length < ending.pattern.length) continue;
        const start = result.length - ending.pattern.length;
        const matches = ending.pattern.every(function(name, index) {
          return result[start + index] === name;
        });

        if (matches) {
          result.splice(start, ending.pattern.length, ending.name);
          break;
        }
      }

      return result;
    }

    function logTropeAnalysis(lineName, analysis, finalNames) {
      // Development trace: this lets us distinguish source extraction from
      // word-local interpretation and final playback-combination rules.
      console.groupCollapsed("Trope analysis " + (lineName || ""));
      analysis.words.forEach(function(word) {
        const names = word.events.map(e => e.name);
        console.log(
          "word " + (word.wordIndex + 1),
          word.text,
          names.length ? names.join(", ") : "(no trope)",
          word.hasPaseq ? "[PASEQ]" : "",
          word.hasMaqaf ? "[MAQAF]" : ""
        );
      });
      console.log("Literal line:", analysis.events.map(e => e.name).join(", "));
      console.log("Final line:", finalNames.join(", "));
      console.groupEnd();
    }

    function resolveTropePlaybackNames(sourceHebrew, lineName) {
      const analysis = extractLiteralTropeLine(sourceHebrew);
      const finalNames = applyTropePlaybackCombinations(analysis.events);
      logTropeAnalysis(lineName, analysis, finalNames);
      return finalNames;
    }

    function buildTropeJsonFromCurrentDisplay() {
      const panels = Array.from(document.querySelectorAll(".line-panel"));

      return {
        name: currentLyricsJson.title || titleInput.value.trim() || buildSelectedRef(),
        description: "Description",
        lines: panels.map(function(panel) {
          const sourceHebrew = panel.querySelector(".source-hebrew");
          return {
            lineName: panel.dataset.lineName || "",
            tropes: resolveTropePlaybackNames(
              sourceHebrew ? sourceHebrew.textContent : "",
              panel.dataset.lineName || ""
            )
          };
        })
      };
    }

    function makeSafeJsonBaseName(value) {
      return String(value || "Sefaria")
        .trim()
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\s+/g, "_");
    }

    // Build a ZIP in the browser without an external library.  The ZIP uses
    // the "stored" method (no compression), which is sufficient for these
    // small JSON export files and avoids a second automatic browser download.
    function crc32(bytes) {
      let crc = 0xFFFFFFFF;

      for (let i = 0; i < bytes.length; i++) {
        crc ^= bytes[i];
        for (let bit = 0; bit < 8; bit++) {
          crc = (crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0);
        }
      }

      return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function writeUint16(view, offset, value) {
      view.setUint16(offset, value & 0xFFFF, true);
    }

    function writeUint32(view, offset, value) {
      view.setUint32(offset, value >>> 0, true);
    }

    function makeStoredZip(files) {
      const encoder = new TextEncoder();
      const prepared = files.map(function(file) {
        const nameBytes = encoder.encode(file.name);
        const dataBytes = encoder.encode(file.text);
        return {
          nameBytes: nameBytes,
          dataBytes: dataBytes,
          crc: crc32(dataBytes),
          localOffset: 0
        };
      });

      let localSize = 0;
      prepared.forEach(function(file) {
        localSize += 30 + file.nameBytes.length + file.dataBytes.length;
      });

      let centralSize = 0;
      prepared.forEach(function(file) {
        centralSize += 46 + file.nameBytes.length;
      });

      const totalSize = localSize + centralSize + 22;
      const buffer = new ArrayBuffer(totalSize);
      const bytes = new Uint8Array(buffer);
      const view = new DataView(buffer);
      let offset = 0;

      prepared.forEach(function(file) {
        file.localOffset = offset;

        writeUint32(view, offset, 0x04034B50); offset += 4;
        writeUint16(view, offset, 20); offset += 2;       // version needed
        writeUint16(view, offset, 0x0800); offset += 2;   // UTF-8 names
        writeUint16(view, offset, 0); offset += 2;        // stored, no compression
        writeUint16(view, offset, 0); offset += 2;        // time
        writeUint16(view, offset, 0); offset += 2;        // date
        writeUint32(view, offset, file.crc); offset += 4;
        writeUint32(view, offset, file.dataBytes.length); offset += 4;
        writeUint32(view, offset, file.dataBytes.length); offset += 4;
        writeUint16(view, offset, file.nameBytes.length); offset += 2;
        writeUint16(view, offset, 0); offset += 2;
        bytes.set(file.nameBytes, offset); offset += file.nameBytes.length;
        bytes.set(file.dataBytes, offset); offset += file.dataBytes.length;
      });

      const centralOffset = offset;

      prepared.forEach(function(file) {
        writeUint32(view, offset, 0x02014B50); offset += 4;
        writeUint16(view, offset, 20); offset += 2;       // version made by
        writeUint16(view, offset, 20); offset += 2;       // version needed
        writeUint16(view, offset, 0x0800); offset += 2;   // UTF-8 names
        writeUint16(view, offset, 0); offset += 2;        // stored
        writeUint16(view, offset, 0); offset += 2;
        writeUint16(view, offset, 0); offset += 2;
        writeUint32(view, offset, file.crc); offset += 4;
        writeUint32(view, offset, file.dataBytes.length); offset += 4;
        writeUint32(view, offset, file.dataBytes.length); offset += 4;
        writeUint16(view, offset, file.nameBytes.length); offset += 2;
        writeUint16(view, offset, 0); offset += 2;        // extra length
        writeUint16(view, offset, 0); offset += 2;        // comment length
        writeUint16(view, offset, 0); offset += 2;        // disk number
        writeUint16(view, offset, 0); offset += 2;        // internal attributes
        writeUint32(view, offset, 0); offset += 4;        // external attributes
        writeUint32(view, offset, file.localOffset); offset += 4;
        bytes.set(file.nameBytes, offset); offset += file.nameBytes.length;
      });

      writeUint32(view, offset, 0x06054B50); offset += 4;
      writeUint16(view, offset, 0); offset += 2;
      writeUint16(view, offset, 0); offset += 2;
      writeUint16(view, offset, prepared.length); offset += 2;
      writeUint16(view, offset, prepared.length); offset += 2;
      writeUint32(view, offset, centralSize); offset += 4;
      writeUint32(view, offset, centralOffset); offset += 4;
      writeUint16(view, offset, 0); offset += 2;

      return new Blob([buffer], { type: "application/zip" });
    }

    function downloadBlob(blob, fileName) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function() {
        URL.revokeObjectURL(url);
      }, 1000);
    }

    function saveLyricsAndTropeJson() {
      const status = document.getElementById("status");
      rebuildJsonFromEditor();

      if (!currentLyricsJson.lines || currentLyricsJson.lines.length === 0) {
        status.textContent = "No Lyrics JSON is available to save.";
        return;
      }

      const tropeJson = buildTropeJsonFromCurrentDisplay();
      const baseName = makeSafeJsonBaseName(
        currentLyricsJson.title || tropeJson.name || "Sefaria"
      );

      const lyricsFileName = baseName + "_lyrics.json";
      const tropeFileName = baseName + ".json";
      const zipFileName = baseName + ".zip";

      const zipBlob = makeStoredZip([
        {
          name: lyricsFileName,
          text: JSON.stringify(currentLyricsJson, null, 2)
        },
        {
          name: tropeFileName,
          text: JSON.stringify(tropeJson, null, 2)
        }
      ]);

      downloadBlob(zipBlob, zipFileName);

      status.textContent =
        "Saved " + zipFileName + " containing " +
        lyricsFileName + " and " + tropeFileName + ".";
    }

function buildDownloadDocument(lines) {
  const docDiv = document.getElementById("downloadDocument");
  docDiv.innerHTML = "";

  const title = document.createElement("div");
  title.textContent = titleInput.value.trim() || buildSelectedRef();
  title.style.fontFamily = "Arial, sans-serif";
  title.style.fontSize = "24px";
  title.style.fontWeight = "bold";
  title.style.textAlign = "center";
  title.style.marginBottom = "24px";

  docDiv.appendChild(title);
const attribution = document.createElement("div");
attribution.textContent =
  lastSefariaData
    ? getSourceAttributionText(lastSefariaData, lastFetchedRef)
    : document.getElementById("sourceAttribution").textContent;attribution.style.fontFamily = "Arial, sans-serif";
attribution.style.fontSize = "13px";
attribution.style.textAlign = "center";
attribution.style.marginBottom = "22px";
attribution.style.color = "#555";

docDiv.appendChild(attribution);
  const table = document.createElement("table");
  table.style.width = "100%";
  table.style.borderCollapse = "collapse";
  table.style.direction = "rtl";
  table.style.tableLayout = "fixed";

  lines.forEach(function(lineData) {
    const tr = document.createElement("tr");

    const verseTd = document.createElement("td");
    verseTd.textContent =
      String(lineData.sourceVerseNumber).padStart(2, "0") + ":";
  verseTd.style.width = "70px";
verseTd.style.direction = "ltr";
verseTd.style.unicodeBidi = "isolate";
verseTd.style.textAlign = "right";
verseTd.style.fontFamily = "Arial, sans-serif";
verseTd.style.fontSize = "24px";
verseTd.style.fontWeight = "bold";
verseTd.style.color = "black";
verseTd.style.verticalAlign = "middle";
verseTd.style.paddingTop = "0px";
verseTd.style.paddingBottom = "6px";
verseTd.style.paddingLeft = "24px";

/* Optical alignment adjustment */
verseTd.style.position = "relative";
verseTd.style.top = "5px";

    const hebrewTd = document.createElement("td");
    hebrewTd.textContent = lineData.displayHebrew;
    hebrewTd.style.verticalAlign = "top";
    hebrewTd.style.direction = "rtl";
    hebrewTd.style.textAlign = "right";
    hebrewTd.style.fontFamily = '"Times New Roman", Times, serif';
    hebrewTd.style.fontSize = "30px";
    hebrewTd.style.lineHeight = "1.8";
    hebrewTd.style.color = "royalblue";
    hebrewTd.style.paddingBottom = "12px";

    tr.appendChild(verseTd);
    tr.appendChild(hebrewTd);

    table.appendChild(tr);
  });

  docDiv.appendChild(table);
}

// Prefer a locally hosted browser bundle. Fall back to two public CDNs.
// To make downloads independent of CDNs, host the docx v8.5.0 browser
// bundle at ./vendor/docx.umd.js alongside Sefaria.js.
let docxLibraryPromise = null;
function loadDocxLibrary() {
  if (window.docx && window.docx.Packer) return Promise.resolve(window.docx);
  if (!docxLibraryPromise) {
    const sources = [
      "./vendor/docx.umd.js",
      "https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js",
      "https://unpkg.com/docx@8.5.0/build/index.umd.js"
    ];
    docxLibraryPromise = new Promise(function(resolve, reject) {
      function trySource(index) {
        if (index >= sources.length) {
          reject(new Error("DOCX library unavailable. Host docx.umd.js in the vendor folder or check CDN access."));
          return;
        }
        const script = document.createElement("script");
        script.src = sources[index];
        script.onload = function() {
          if (window.docx && window.docx.Packer) resolve(window.docx);
          else { script.remove(); trySource(index + 1); }
        };
        script.onerror = function() { script.remove(); trySource(index + 1); };
        document.head.appendChild(script);
      }
      trySource(0);
    }).catch(function(error) {
      docxLibraryPromise = null;
      throw error;
    });
  }
  return docxLibraryPromise;
}

function initializeOutputDocumentsModal() {
  const modal = document.getElementById("outputDocumentsModal");
  const none = document.getElementById("outputNone");
  const choices = [
    document.getElementById("outputLineByLineDocx"),
    document.getElementById("outputFullParagraphDocx"),
    document.getElementById("outputLineByLineText"),
    document.getElementById("outputBlockTextDocx")
  ].filter(Boolean);
  const closeButton = document.getElementById("outputDocumentsClose");
  const downloadButton = document.getElementById("downloadSelectionsBtn");

  if (!modal || !none || choices.length !== 4 || !downloadButton) return;

  function resetSelections() {
    none.checked = true;
    choices.forEach(function(choice) { choice.checked = false; });
  }

  none.addEventListener("change", function() {
    if (none.checked) {
      choices.forEach(function(choice) { choice.checked = false; });
    } else if (!choices.some(function(choice) { return choice.checked; })) {
      none.checked = true;
    }
  });

  choices.forEach(function(choice) {
    choice.addEventListener("change", function() {
      if (choice.checked) none.checked = false;
      if (!choices.some(function(item) { return item.checked; })) none.checked = true;
    });
  });

  if (closeButton) {
    closeButton.addEventListener("click", function() {
      resetSelections();
    });
  }

  downloadButton.addEventListener("click", async function() {
    if (none.checked || !choices.some(function(choice) { return choice.checked; })) {
      modal.classList.remove("open");
      resetSelections();
      return;
    }

    try {
      downloadButton.disabled = true;
      await downloadSelectedDocuments({
        lineDocx: document.getElementById("outputLineByLineDocx").checked,
        fullDocx: document.getElementById("outputFullParagraphDocx").checked,
        lineText: document.getElementById("outputLineByLineText").checked,
        blockDocx: document.getElementById("outputBlockTextDocx").checked
      });
      modal.classList.remove("open");
      resetSelections();
    } finally {
      downloadButton.disabled = false;
    }
  });
}

function getDocumentOutputData() {
  const docDiv = document.getElementById("downloadDocument");
  const title = titleInput.value.trim() || buildSelectedRef();
  const safeName = title.replace(/[\\/:*?"<>|]/g, "_");
  const attributionText =
    docDiv && docDiv.children[1] ? docDiv.children[1].textContent || "" : "";

  const verses = [];
  if (docDiv) {
    Array.from(docDiv.querySelectorAll("table tr")).forEach(function(sourceRow) {
      const cells = sourceRow.querySelectorAll("td");
      if (cells.length < 2) return;
      const number = (cells[0].textContent || "").trim().replace(/[:：]/g, "");
      verses.push({
        number: String(number).padStart(2, "0"),
        hebrew: cells[1].textContent || ""
      });
    });
  }

  return { title: title, safeName: safeName, attributionText: attributionText, verses: verses };
}

function makeDocxHeadingChildren(d, data) {
  return [
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new d.TextRun({
        text: data.title, font: "Arial", size: 36, bold: true, rightToLeft: false
      })]
    }),
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new d.TextRun({
        text: data.attributionText, font: "Arial", size: 20,
        color: "555555", rightToLeft: false
      })]
    }),
    new d.Paragraph({ spacing: { after: 0 }, children: [] }),
    new d.Paragraph({ spacing: { after: 0 }, children: [] })
  ];
}

function getDocxStyles() {
  return {
    paragraphStyles: [
      {
        id: "NoSpacing",
        name: "No Spacing",
        quickFormat: true,
        paragraph: { spacing: { after: 0, line: 240, lineRule: "auto" } }
      },
      {
        id: "HebrewOutdentRTL",
        name: "Hebrew Outdent RTL",
        basedOn: "NoSpacing",
        quickFormat: true,
        paragraph: { bidirectional: true, indent: { left: 720, hanging: 720 } },
        run: { font: "Times New Roman", size: 40 }
      }
    ]
  };
}

function getCommonDocxPage() {
  return { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } };
}

async function createLineByLineDocxBlob(d, data) {
  const hebrewChildren = data.verses.map(function(verse) {
    return new d.Paragraph({
      style: "HebrewOutdentRTL",
      children: [
        new d.TextRun({
          text: ":" + verse.number + "\t",
          bold: true, font: "Arial", size: 28,
          rightToLeft: false, color: "000000"
        }),
        new d.TextRun({
          text: verse.hebrew,
          rightToLeft: true, font: "Times New Roman", size: 40,
          color: "4169E1"
        })
      ]
    });
  });

  const page = getCommonDocxPage();
  const documentFile = new d.Document({
    styles: getDocxStyles(),
    sections: [
      { properties: { page: page }, children: makeDocxHeadingChildren(d, data) },
      {
        properties: { type: d.SectionType ? d.SectionType.CONTINUOUS : undefined, page: page },
        children: hebrewChildren
      }
    ]
  });
  return d.Packer.toBlob(documentFile);
}

async function createFullParagraphDocxBlob(d, data, blockText = false) {
  const runs = [];
  if (blockText) {
    data.verses.forEach(function(verse, index) {
      runs.push(new d.TextRun({
        text: verse.hebrew,
        break: index > 0 ? 1 : undefined,
        rightToLeft: true, font: "Times New Roman", size: 40,
        color: "4169E1"
      }));
    });
  } else {
    data.verses.forEach(function(verse, index) {
      if (index > 0) {
        runs.push(new d.TextRun({ text: "   ", rightToLeft: true, font: "Times New Roman", size: 40 }));
      }
      // Same mixed-direction run pattern as the tested line-by-line document,
      // but all verses remain in one RTL paragraph and wrap naturally.
      runs.push(new d.TextRun({
        text: ":" + verse.number,
        bold: true, font: "Arial", size: 28,
        rightToLeft: false, color: "000000"
      }));
      runs.push(new d.TextRun({
        text: " " + verse.hebrew,
        rightToLeft: true, font: "Times New Roman", size: 40,
        color: "4169E1"
      }));
    });
  }

  const page = getCommonDocxPage();
  const fullParagraph = new d.Paragraph({
    bidirectional: true,
    alignment: blockText ? "start" : d.AlignmentType.RIGHT,
    children: runs
  });

  const documentFile = new d.Document({
    styles: getDocxStyles(),
    sections: [
      { properties: { page: page }, children: makeDocxHeadingChildren(d, data) },
      {
        properties: { type: d.SectionType ? d.SectionType.CONTINUOUS : undefined, page: page },
        children: [fullParagraph]
      }
    ]
  });
  return d.Packer.toBlob(documentFile);
}

function createLineByLineText(data) {
  return data.verses.map(function(verse) {
    return verse.number + ":\t" + verse.hebrew;
  }).join("\r\n");
}

async function makeStoredZipFromEntries(entries) {
  const encoder = new TextEncoder();
  const prepared = [];

  for (const entry of entries) {
    let dataBytes;
    if (entry.blob) {
      dataBytes = new Uint8Array(await entry.blob.arrayBuffer());
    } else if (entry.bytes) {
      dataBytes = entry.bytes;
    } else {
      dataBytes = encoder.encode(entry.text || "");
    }
    prepared.push({
      nameBytes: encoder.encode(entry.name),
      dataBytes: dataBytes,
      crc: crc32(dataBytes),
      localOffset: 0
    });
  }

  let localSize = 0;
  let centralSize = 0;
  prepared.forEach(function(file) {
    localSize += 30 + file.nameBytes.length + file.dataBytes.length;
    centralSize += 46 + file.nameBytes.length;
  });

  const buffer = new ArrayBuffer(localSize + centralSize + 22);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let offset = 0;

  prepared.forEach(function(file) {
    file.localOffset = offset;
    writeUint32(view, offset, 0x04034B50); offset += 4;
    writeUint16(view, offset, 20); offset += 2;
    writeUint16(view, offset, 0x0800); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint32(view, offset, file.crc); offset += 4;
    writeUint32(view, offset, file.dataBytes.length); offset += 4;
    writeUint32(view, offset, file.dataBytes.length); offset += 4;
    writeUint16(view, offset, file.nameBytes.length); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    bytes.set(file.nameBytes, offset); offset += file.nameBytes.length;
    bytes.set(file.dataBytes, offset); offset += file.dataBytes.length;
  });

  const centralOffset = offset;
  prepared.forEach(function(file) {
    writeUint32(view, offset, 0x02014B50); offset += 4;
    writeUint16(view, offset, 20); offset += 2;
    writeUint16(view, offset, 20); offset += 2;
    writeUint16(view, offset, 0x0800); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint32(view, offset, file.crc); offset += 4;
    writeUint32(view, offset, file.dataBytes.length); offset += 4;
    writeUint32(view, offset, file.dataBytes.length); offset += 4;
    writeUint16(view, offset, file.nameBytes.length); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint16(view, offset, 0); offset += 2;
    writeUint32(view, offset, 0); offset += 4;
    writeUint32(view, offset, file.localOffset); offset += 4;
    bytes.set(file.nameBytes, offset); offset += file.nameBytes.length;
  });

  writeUint32(view, offset, 0x06054B50); offset += 4;
  writeUint16(view, offset, 0); offset += 2;
  writeUint16(view, offset, 0); offset += 2;
  writeUint16(view, offset, prepared.length); offset += 2;
  writeUint16(view, offset, prepared.length); offset += 2;
  writeUint32(view, offset, centralSize); offset += 4;
  writeUint32(view, offset, centralOffset); offset += 4;
  writeUint16(view, offset, 0); offset += 2;

  return new Blob([buffer], { type: "application/zip" });
}

async function downloadSelectedDocuments(selection) {
  const status = document.getElementById("status");
  const data = getDocumentOutputData();

  if (!data.verses.length) {
    if (status) status.textContent = "No Hebrew text is available to download.";
    return;
  }

  try {
    if (status) status.textContent = "Creating selected output documents...";
    const entries = [];
    let d = null;

    if (selection.lineDocx || selection.fullDocx || selection.blockDocx) {
      d = await loadDocxLibrary();
    }

    if (selection.lineDocx) {
      entries.push({
        name: data.safeName + "_Line.docx",
        blob: await createLineByLineDocxBlob(d, data)
      });
    }

    if (selection.fullDocx) {
      entries.push({
        name: data.safeName + "_Full.docx",
        blob: await createFullParagraphDocxBlob(d, data)
      });
    }

    if (selection.blockDocx) {
      entries.push({
        name: data.safeName + "_Block.docx",
        blob: await createFullParagraphDocxBlob(d, data, true)
      });
    }

    if (selection.lineText) {
      entries.push({
        name: data.safeName + ".txt",
        text: createLineByLineText(data)
      });
    }

    if (!entries.length) return;

    if (selection.blockDocx && entries.length === 1) {
      const blockDocument = entries[0];
      downloadBlob(blockDocument.blob, blockDocument.name);
      if (status) status.textContent = "Saved " + blockDocument.name + ".";
      return;
    }

    const zipName = data.safeName + "_Documents.zip";
    const zipBlob = await makeStoredZipFromEntries(entries);
    downloadBlob(zipBlob, zipName);

    if (status) {
      status.textContent = "Saved " + zipName + " containing " +
        entries.map(function(entry) { return entry.name; }).join(", ") + ".";
    }
  } catch (error) {
    console.error("Document download failed:", error);
    if (status) status.textContent = "Document download failed: " + error.message;
    alert("Could not create the selected documents: " + error.message);
    throw error;
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
function getSourceAttributionText(data, requestedRef) {
  const version = findHebrewVersion(data);

  const refText = requestedRef || (data && data.ref) || buildSelectedRef();
//if (selectedTropeType === "dual") {
  //return "Source: Standard Sefaria Hebrew text with dual accents, retrieved via the Sefaria API";
//}
  let versionTitle = "";
  let versionSource = "";

  if (version) {
    versionTitle = version.versionTitle || "";
    versionSource = version.versionSource || "";
  } else {
    versionTitle = data.versionTitle || "";
    versionSource = data.versionSource || "";
  }

  let sourceName = versionTitle || "Default Hebrew text";

  if (versionSource.includes("he.wikisource.org")) {
    sourceName = sourceName
      .replace("Wikisource -- ", "")
      .replace("Wikisource_--_", "")
      .replace(/_/g, " ");

  return "Source: Hebrew Wikisource, " +
  sourceName +
  ", retrieved via the Sefaria API";
  }

 return "Source: " +
  sourceName +
  ", retrieved via the Sefaria API";
}

function updateSourceAttribution(data, requestedRef) {
  const attributionDiv = document.getElementById("sourceAttribution");
  if (!attributionDiv) return;

  attributionDiv.textContent = getSourceAttributionText(data, requestedRef);
}
function responseHasNoText(data) {
  const sourceVersion = findHebrewVersion(data);

  const rawText =
    data && data.text !== undefined
      ? data.text
      : (sourceVersion && sourceVersion.text !== undefined ? sourceVersion.text : null);

  if (rawText === null || rawText === undefined) return true;

  const textArray = flattenSefariaText(rawText);
  return textArray.length === 0 || textArray.every(function (item) {
    return !String(item).trim();
  });
}
function replaceColonWithSofPasuq(text) {
  return text.replace(/:/g, "\u05C3");
}
window.addEventListener("load", () => {
    const splash = document.getElementById("splash-screen");
    const mainDOM = document.getElementById("main-app-dom");

    setTimeout(() => {
        splash.style.opacity = "0";
        mainDOM.classList.add("visible");

        setTimeout(() => {
            splash.remove();
        }, 2000);

    }, 5000);
});
