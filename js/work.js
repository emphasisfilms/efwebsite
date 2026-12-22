/* Work index filters */
document.addEventListener('DOMContentLoaded', function () {
    var root = document.querySelector('[data-work-filters]');
    if (!root) return;

    var items = Array.prototype.slice.call(document.querySelectorAll('.work-index .work-item'));
    var empty = document.querySelector('.work-filter-empty');
    var type = 'all';
    var year = 'all';

    function setActive(group, attr, value) {
        root.querySelectorAll('[' + attr + ']').forEach(function (btn) {
            var on = btn.getAttribute(attr) === value;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function apply() {
        var visible = 0;
        items.forEach(function (item) {
            var types = (item.getAttribute('data-types') || '').split(/\s+/);
            var itemYears = (item.getAttribute('data-years') || '').split(/\s+/);
            var typeOk = type === 'all' || types.indexOf(type) !== -1;
            var yearOk = year === 'all' || itemYears.indexOf(year) !== -1;
            var show = typeOk && yearOk;
            item.hidden = !show;
            if (show) visible += 1;
        });
        if (empty) empty.hidden = visible !== 0;
    }

    root.addEventListener('click', function (event) {
        var btn = event.target.closest('button');
        if (!btn) return;
        if (btn.hasAttribute('data-filter-type')) {
            type = btn.getAttribute('data-filter-type');
            setActive(root, 'data-filter-type', type);
            apply();
        }
        if (btn.hasAttribute('data-filter-year')) {
            year = btn.getAttribute('data-filter-year');
            setActive(root, 'data-filter-year', year);
            apply();
        }
    });
});
