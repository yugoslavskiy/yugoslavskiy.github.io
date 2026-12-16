//Переключалка языка в шапке: пункты помечены data-lang-switch="<код языка>".
//Ссылки строятся на клиенте — переписыватель subdirectory не должен их трогать,
//и локальный предпросмотр (http.server) работает без правок.
(function () {
    //Префикс языка в адресе - код любого пункта переключалки, кроме корневого ru
    function stripLangPrefix(path) {
        var items = document.querySelectorAll("[data-lang-switch]");
        for (var i = 0; i < items.length; i++) {
            var code = items[i].getAttribute("data-lang-switch");
            if (code === "ru") continue;
            if (path === "/" + code) return "";
            if (path.indexOf("/" + code + "/") === 0) return path.slice(code.length + 1);
        }
        return path;
    }

    document.addEventListener("click", function (ev) {
        var el = ev.target.closest ? ev.target.closest("[data-lang-switch]") : null;
        if (!el) return;
        ev.preventDefault();
        var target = el.getAttribute("data-lang-switch");
        try { localStorage.setItem("dclst-lang", target); } catch (e) {}
        var path = stripLangPrefix(window.location.pathname);
        if (!path) path = "/";
        var prefix = target === "ru" ? "" : "/" + target;
        window.location.href = prefix + path + window.location.search + window.location.hash;
    });
})();
