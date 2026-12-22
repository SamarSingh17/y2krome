/* Y2Krome — theme scripts. No dependencies. */
(function () {
  'use strict';

  var Y2K = window.Y2K || {};
  var strings = Y2K.strings || {};
  var root = (Y2K.routes && Y2K.routes.root) || '/';
  if (root.slice(-1) !== '/') root += '/';

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $$(selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Money: mirrors Liquid's money_without_trailing_zeros ------------------ */
  function formatMoney(cents) {
    var format = (Y2K.moneyFormat || '₹{{amount}}').replace(/<[^>]*>/g, '');
    var amount = Number(cents) || 0;
    function delimit(precision, thousands, decimal) {
      var parts = (amount / 100).toFixed(precision).split('.');
      parts[0] = parts[0].replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1' + thousands);
      return parts[1] ? parts[0] + decimal + parts[1] : parts[0];
    }
    var token = (format.match(/\{\{\s*(\w+)\s*\}\}/) || [])[1];
    var value;
    switch (token) {
      case 'amount_no_decimals': value = delimit(0, ',', '.'); break;
      case 'amount_with_comma_separator': value = delimit(2, '.', ','); break;
      case 'amount_no_decimals_with_comma_separator': value = delimit(0, '.', ','); break;
      case 'amount_with_apostrophe_separator': value = delimit(2, "'", '.'); break;
      default: value = delimit(2, ',', '.');
    }
    value = value.replace(/[.,]00$/, '');
    return format.replace(/\{\{\s*\w+\s*\}\}/, value);
  }

  /* Cart count + toast ----------------------------------------------------- */
  function setCartCount(count) {
    $$('[data-cart-count]').forEach(function (el) {
      el.textContent = count;
      el.hidden = count === 0;
    });
  }

  var toastTimer;
  function showToast(text) {
    var toast = $('[data-toast]');
    if (!toast) return;
    $('[data-toast-text]', toast).textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 4500);
  }

  /* Add to cart (falls back to a normal form post without JS) -------------- */
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form.matches || !form.matches('form[data-product-form]')) return;
    if (Y2K.cartType === 'page' || !window.fetch || !window.FormData) return;
    event.preventDefault();

    var button = form.querySelector('[name="add"]');
    var errorBox = form.querySelector('[data-form-error]');
    if (errorBox) errorBox.hidden = true;
    if (button) {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
    }

    fetch(root + 'cart/add.js', {
      method: 'POST',
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: new FormData(form)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error(data.description || data.message || 'Could not add to cart');
          return data;
        });
      })
      .then(function (item) {
        showToast((item.product_title ? item.product_title + ' — ' : '') + (strings.added || 'Added to cart'));
        return fetch(root + 'cart.js', { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); });
      })
      .then(function (cart) { setCartCount(cart.item_count); })
      .catch(function (error) {
        if (errorBox) {
          errorBox.textContent = error.message;
          errorBox.hidden = false;
        } else {
          showToast(error.message);
        }
      })
      .then(function () {
        if (!button) return;
        button.removeAttribute('aria-busy');
        button.disabled = button.hasAttribute('data-unavailable');
      });
  });

  /* Quantity steppers ------------------------------------------------------ */
  document.addEventListener('click', function (event) {
    var step = event.target.closest('[data-qty-step]');
    if (!step) return;
    var input = step.parentNode.querySelector('input');
    var min = Number(input.min || 0);
    var next = Math.max(min, (Number(input.value) || 0) + Number(step.getAttribute('data-qty-step')));
    if (next === Number(input.value)) return;
    input.value = next;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  /* Cart page: submit quantity changes automatically ----------------------- */
  var cartForm = $('[data-cart-form]');
  if (cartForm) {
    var cartTimer;
    cartForm.addEventListener('change', function (event) {
      if (!event.target.matches('input[name="updates[]"]')) return;
      clearTimeout(cartTimer);
      cartTimer = setTimeout(function () {
        var update = $('[data-cart-update]', cartForm);
        if (cartForm.requestSubmit && update) cartForm.requestSubmit(update);
        else cartForm.submit();
      }, 450);
    });
  }

  /* Collection filters ----------------------------------------------------- */
  $$('[data-filter-form]').forEach(function (form) {
    form.addEventListener('change', function (event) {
      if (event.target.matches('[data-auto-submit]')) form.submit();
    });
  });
  document.addEventListener('click', function (event) {
    $$('details[data-filter][open]').forEach(function (details) {
      if (!details.contains(event.target)) details.open = false;
    });
  });

  /* Mobile drawer ---------------------------------------------------------- */
  $$('[data-drawer]').forEach(function (drawer) {
    drawer.addEventListener('toggle', function () {
      document.body.classList.toggle('drawer-open', drawer.open);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && drawer.open) {
        drawer.open = false;
        $('summary', drawer).focus();
      }
    });
  });

  /* Header: solid backdrop + logo once the hero wordmark scrolls away ------ */
  var header = $('[data-header]');
  if (header) {
    var hero = $('.hero__word');
    var onScroll = function () {
      var limit = hero ? hero.getBoundingClientRect().bottom - 20 : 0;
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      header.classList.toggle('is-past-hero', !hero || limit < header.offsetHeight);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* Wishlist hearts (remembered in this browser only) ---------------------- */
  var WISH_KEY = 'y2k-wishlist';
  function readWish() {
    try { return JSON.parse(localStorage.getItem(WISH_KEY)) || []; } catch (e) { return []; }
  }
  function writeWish(list) {
    try { localStorage.setItem(WISH_KEY, JSON.stringify(list)); } catch (e) { /* storage blocked */ }
  }
  var wished = readWish();
  $$('[data-wish]').forEach(function (btn) {
    btn.setAttribute('aria-pressed', String(wished.indexOf(btn.getAttribute('data-wish')) !== -1));
  });
  document.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-wish]');
    if (!btn) return;
    var handle = btn.getAttribute('data-wish');
    var list = readWish();
    var at = list.indexOf(handle);
    if (at === -1) list.push(handle); else list.splice(at, 1);
    writeWish(list);
    $$('[data-wish="' + handle + '"]').forEach(function (b) { b.setAttribute('aria-pressed', String(at === -1)); });
  });

  /* Editorial mosaic: swap the cover for the video on play ----------------- */
  document.addEventListener('click', function (event) {
    var play = event.target.closest('[data-mosaic-play]');
    if (!play) return;
    var tile = play.closest('[data-mosaic-video]');
    var tpl = $('[data-mosaic-template]', tile);
    if (!tpl) return;
    tile.appendChild(tpl.content.cloneNode(true));
    tile.classList.add('is-playing');
    var video = $('video', tile);
    if (video && video.play) video.play().catch(function () {});
  });

  /* Product gallery -------------------------------------------------------- */
  $$('[data-gallery]').forEach(function (gallery) {
    var track = $('[data-gallery-track]', gallery);
    var counter = $('[data-gallery-count]', gallery);
    var thumbs = $$('[data-thumb]', gallery);
    var slides = $$('.gallery__slide', track);
    var total = pad(slides.length);

    function setActive(index) {
      thumbs.forEach(function (thumb, n) { thumb.classList.toggle('is-active', n === index); });
      if (counter) counter.textContent = pad(index + 1) + ' / ' + total;
    }
    function goTo(index) {
      if (slides[index]) track.scrollTo({ left: slides[index].offsetLeft, behavior: 'smooth' });
    }

    thumbs.forEach(function (thumb) {
      thumb.addEventListener('click', function () { goTo(Number(thumb.getAttribute('data-thumb'))); });
    });

    var ticking = false;
    track.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        setActive(Math.round(track.scrollLeft / track.clientWidth));
      });
    }, { passive: true });

    gallery.goToMedia = function (mediaId) {
      for (var i = 0; i < slides.length; i++) {
        if (slides[i].getAttribute('data-media-id') === String(mediaId)) return goTo(i);
      }
    };
  });

  /* Variant picker --------------------------------------------------------- */
  function renderPrice(section, variant) {
    var wrap = $('[data-price-wrap]', section);
    if (!wrap) return;
    var onSale = variant.compare_at_price && variant.compare_at_price > variant.price;
    var html = '<div class="price price--lg' + (onSale ? ' price--sale' : '') + '" data-price>';
    if (onSale) {
      html += '<span class="visually-hidden">' + escapeHtml(strings.salePrice || 'Sale price') + '</span>';
      html += '<span class="price__now">' + escapeHtml(formatMoney(variant.price)) + '</span>';
      html += '<span class="visually-hidden">' + escapeHtml(strings.regularPrice || 'Regular price') + '</span>';
      html += '<s class="price__was">' + escapeHtml(formatMoney(variant.compare_at_price)) + '</s>';
      var save = (strings.save || 'Save [amount]').replace('[amount]', formatMoney(variant.compare_at_price - variant.price));
      html += '<span class="price__save">' + escapeHtml(save) + '</span>';
    } else {
      html += '<span class="price__now">' + escapeHtml(formatMoney(variant.price)) + '</span>';
    }
    wrap.innerHTML = html + '</div>';
  }

  $$('[data-variant-picker]').forEach(function (picker) {
    var section = picker.closest('[data-product-section]');
    var json = $('[data-variants-json]', picker);
    if (!json) return;
    var variants = JSON.parse(json.textContent);
    var form = document.getElementById(picker.getAttribute('data-form-id'));
    var fieldsets = $$('fieldset', picker);

    picker.addEventListener('change', function () {
      var selected = fieldsets.map(function (fieldset) {
        var checked = $('input:checked', fieldset);
        return checked ? checked.value : null;
      });
      fieldsets.forEach(function (fieldset, i) {
        var label = $('[data-option-value]', fieldset);
        if (label) label.textContent = selected[i];
      });

      var variant = variants.find(function (v) {
        return v.options.every(function (option, i) { return option === selected[i]; });
      });
      var button = form && $('[data-add-button]', form);
      var label = button && $('[data-add-label]', button);

      if (!variant) {
        if (button) {
          button.disabled = true;
          button.setAttribute('data-unavailable', '');
          label.textContent = strings.unavailable || 'Unavailable';
        }
        return;
      }

      if (form) $('[data-variant-id]', form).value = variant.id;
      if (button) {
        button.disabled = !variant.available;
        button.toggleAttribute('data-unavailable', !variant.available);
        label.textContent = variant.available ? strings.addToCart : strings.soldOut;
      }
      renderPrice(section, variant);

      var url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url.toString());

      if (variant.featured_media) {
        var gallery = $('[data-gallery]', section);
        if (gallery && gallery.goToMedia) gallery.goToMedia(variant.featured_media.id);
      }
    });
  });
})();
