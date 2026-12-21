(function () {
  var forms = document.querySelectorAll('.signup-form');
  Array.prototype.forEach.call(forms, function (form) {
    var input = form.querySelector('input[type=email]');
    var button = form.querySelector('button[type=submit]');
    var status = form.querySelector('.signup-status');
    function show(msg, ok) {
      status.textContent = msg;
      status.className = 'signup-status ' + (ok ? 'is-ok' : 'is-error');
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        show('Please enter a valid email address.', false);
        input.focus();
        return;
      }
      button.disabled = true;
      status.textContent = 'Sending…';
      status.className = 'signup-status';
      fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, website: form.website.value })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
      }).then(function (res) {
        if (res.ok) { show('Thank you! You are subscribed.', true); form.reset(); }
        else { show(res.d.error || 'Something went wrong. Please try again.', false); }
      }).catch(function () {
        show('Network error. Please try again.', false);
      }).then(function () { button.disabled = false; });
    });
  });
})();
