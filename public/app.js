// Pressing a flag tab opens its note and tints its sentence on the sheet.
// Wide screens pin the note beside the tab; narrower screens keep it under the sheet.
// Without this script the page still works: the first flag is open in the HTML,
// and every flag is listed in full in the section below.
(function () {
  document.documentElement.classList.add("js");

  var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab[data-flag]"));
  var slip = document.getElementById("slip");
  var sheet = document.getElementById("sheet");
  if (!tabs.length || !slip || !sheet) return;

  var ranked = Array.prototype.slice.call(document.querySelectorAll(".flags .flag"));
  var total = ranked.length;
  var wide = window.matchMedia("(min-width: 75rem)");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var current = null;

  // Tabs slide out worst first, whatever order they sit in on the sheet.
  tabs.forEach(function (tab) {
    var rank = ranked.findIndex(function (f) { return f.id === tab.dataset.flag; });
    tab.style.setProperty("--order", String(rank));
  });

  // Tabs never move off their lines: they are the page's promise that each flag
  // points at its exact sentence. On wide screens the note goes in the free space
  // below its tab, else above it, else under the sheet like on narrower screens.
  function place() {
    slip.style.top = "";
    if (!current) return;
    var clause = current.closest(".clause");
    if (!wide.matches) { sheet.after(slip); return; }

    clause.appendChild(slip);
    var gap = 8;
    var i = tabs.indexOf(current);
    var tabTop = clause.offsetTop + current.offsetTop;
    var tabBottom = tabTop + current.offsetHeight;
    var next = tabs[i + 1], prev = tabs[i - 1];
    var below = next ? next.closest(".clause").offsetTop + next.offsetTop - gap : Infinity;
    var above = prev ? prev.closest(".clause").offsetTop + prev.offsetTop + prev.offsetHeight + gap : 0;
    var h = slip.offsetHeight;

    if (tabBottom + h <= below) {
      slip.style.top = (current.offsetTop + current.offsetHeight) + "px";
    } else if (tabTop - h >= above) {
      slip.style.top = (current.offsetTop - h) + "px";
    } else {
      sheet.after(slip);
    }
  }

  function open(tab, how) {
    var flag = document.getElementById(tab.dataset.flag);
    var clause = tab.closest(".clause");
    if (!flag || !clause) return;
    current = tab;

    tabs.forEach(function (t) {
      t.setAttribute("aria-expanded", t === tab ? "true" : "false");
      t.closest(".clause").classList.toggle("is-open", t === tab);
    });

    slip.className = "slip slip-" + clause.dataset.sev;
    slip.querySelector(".slip-sev").textContent = flag.querySelector(".flag-sev").textContent;
    slip.querySelector(".slip-rank").textContent = (ranked.indexOf(flag) + 1) + " of " + total + ", worst first";
    slip.querySelector(".slip-claim").textContent = flag.querySelector(".flag-claim").textContent;
    slip.querySelector(".slip-from").textContent =
      "From clause " + clause.querySelector(".num").textContent + ", tinted on the sheet.";
    place();

    if (how === "key") tab.focus();
    if (how && !wide.matches) {
      slip.scrollIntoView({ block: "nearest", behavior: reduce.matches ? "auto" : "smooth" });
    }
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { open(tab, "click"); });
    tab.addEventListener("keydown", function (e) {
      var next = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : null;
      if (next === null || !tabs[next]) return;
      e.preventDefault();
      open(tabs[next], "key");
    });
  });

  wide.addEventListener("change", place);
  window.addEventListener("resize", function () { if (wide.matches) place(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);

  var start = tabs.find(function (t) { return t.getAttribute("aria-expanded") === "true"; }) || tabs[0];
  open(start, null);
})();
