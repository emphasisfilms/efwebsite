/* Work index filters. The full listing stays in the HTML. */
document.addEventListener('DOMContentLoaded', function () {
    var root = document.querySelector('[data-work-filters]');
    if (!root) return;

    var items = Array.prototype.slice.call(document.querySelectorAll('.work-index .work-item'));
    var empty = document.querySelector('.work-filter-empty');
    var type = 'all';
    var year = 'all';
    var venue = 'all';

    function setActive(attr, value) {
        root.querySelectorAll('[' + attr + ']').forEach(function (link) {
            var on = link.getAttribute(attr) === value;
            link.classList.toggle('is-active', on);
        });
    }

    function apply() {
        var visible = 0;
        items.forEach(function (item) {
            var types = (item.getAttribute('data-types') || '').split(/\s+/);
            var itemYears = (item.getAttribute('data-years') || '').split(/\s+/);
            var itemVenue = item.getAttribute('data-venue') || '';
            var show = (type === 'all' || types.indexOf(type) !== -1)
                && (year === 'all' || itemYears.indexOf(year) !== -1)
                && (venue === 'all' || itemVenue === venue);
            item.hidden = !show;
            if (show) visible += 1;
        });
        if (empty) empty.hidden = visible !== 0;
    }

    function readHash() {
        var hash = (location.hash || '').replace(/^#/, '');
        if (hash.indexOf('type-') === 0) type = hash.slice(5);
        if (hash.indexOf('year-') === 0) year = hash.slice(5);
        if (hash.indexOf('venue-') === 0) {
            var slug = hash.slice(6);
            var match = root.querySelector('[data-filter-venue]');
            root.querySelectorAll('[data-filter-venue]').forEach(function (link) {
                var value = link.getAttribute('data-filter-venue') || '';
                if (value.replace(/[^a-z0-9]+/g, '-') === slug) venue = value;
            });
            if (!match) venue = 'all';
        }
        setActive('data-filter-type', type);
        setActive('data-filter-year', year);
        setActive('data-filter-venue', venue);
        apply();
    }

    root.addEventListener('click', function (event) {
        var link = event.target.closest('a');
        if (!link) return;
        if (link.hasAttribute('data-filter-type')) {
            event.preventDefault();
            type = link.getAttribute('data-filter-type');
            setActive('data-filter-type', type);
            apply();
        }
        if (link.hasAttribute('data-filter-year')) {
            event.preventDefault();
            year = link.getAttribute('data-filter-year');
            setActive('data-filter-year', year);
            apply();
        }
        if (link.hasAttribute('data-filter-venue')) {
            event.preventDefault();
            venue = link.getAttribute('data-filter-venue');
            setActive('data-filter-venue', venue);
            apply();
        }
    });

    readHash();
});
