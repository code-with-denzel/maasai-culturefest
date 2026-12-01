
(function () {
  var PRICES = { regular: 350, vip: 500 };
  var WHATSAPP_NUMBER = "254703807162";
  var type = "regular";
  var qty = 1;

  var $ = function (id) {
    return document.getElementById(id);
  };

  function kes(amount) {
    return "KES " + amount.toLocaleString("en-KE");
  }

  function days() {
    var d = Math.ceil(
      (new Date(2026, 11, 15) - new Date()) / 864e5
    );

    if ($("days")) {
      $("days").textContent =
        d > 0 ? d + " days to go" :
        d === 0 ? "it's today!" :
        "event passed";
    }
  }

  function sync() {
    $("t-regular").className =
      "type" + (type === "regular" ? " sel" : "");

    $("t-vip").className =
      "type" + (type === "vip" ? " sel" : "");

    $("qty").textContent = qty;
    $("total").textContent = kes(PRICES[type] * qty);
  }

  function makeReference() {
    var bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);

    return "KU-" + Array.from(bytes).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("").toUpperCase();
  }

  $("t-regular").onclick = function () {
    type = "regular";
    sync();
  };

  $("t-vip").onclick = function () {
    type = "vip";
    sync();
  };

  $("minus").onclick = function () {
    if (qty > 1) {
      qty--;
      sync();
    }
  };

  $("plus").onclick = function () {
    if (qty < 10) {
      qty++;
      sync();
    }
  };

  $("book").onclick = async function () {
    var name = $("name").value.trim();
    var phone = $("phone").value.replace(/[\s-]/g, "");
    var email = $("email").value.trim();
    var err = $("err");
    var bookButton = $("book");
    var total = PRICES[type] * qty;

    err.style.color = "";
    err.textContent = "";

    if (name.length < 2) {
      err.textContent = "Enter your full name.";
      return;
    }

    if (!/^(\+?254|0)[17]\d{8}$/.test(phone)) {
      err.textContent = "Enter a valid Kenyan phone number.";
      return;
    }

    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      err.textContent = "That email doesn’t look right.";
      return;
    }

    if (!window.db) {
      err.textContent =
        "Booking service is not available. Please try again shortly.";
      console.error("Supabase client (window.db) is missing.");
      return;
    }

    var whatsappWindow = window.open("about:blank", "_blank");

    bookButton.disabled = true;
    bookButton.textContent = "Saving booking...";

    var reference = makeReference();

    var booking = {
      booking_reference: reference,
      customer_name: name,
      customer_phone: phone,
      customer_email: email || null,
      regular_quantity: type === "regular" ? qty : 0,
      vip_quantity: type === "vip" ? qty : 0
    };

    try {
      var result = await window.db.from("bookings").insert([booking]);

      if (result.error) throw result.error;

      var ticketDescription =
        qty + " " + (type === "vip" ? "VIP" : "Regular") +
        " ticket" + (qty > 1 ? "s" : "");

      var message = [
        "Hello! I'd like to book tickets for the KU Maasai Cultural & Culinary Festival.",
        "Booking reference: " + reference,
        "Name: " + name,
        "Phone: " + phone,
        email ? "Email: " + email : null,
        "Tickets: " + ticketDescription,
        "Total: " + kes(total),
        "Please share the payment instructions."
      ].filter(Boolean).join("\n");

      var whatsappUrl =
        "https://wa.me/" + WHATSAPP_NUMBER +
        "?text=" + encodeURIComponent(message);

      if (whatsappWindow) {
        whatsappWindow.location.href = whatsappUrl;
      } else {
        window.location.href = whatsappUrl;
      }

      err.style.color = "#2e7d32";
      err.textContent =
        "Booking saved! Your reference is " + reference +
        ". Continue in WhatsApp to arrange payment.";

      $("booking-note").textContent =
        "Your booking " + reference +
        " is awaiting payment. Your ticket will be available after the handler confirms payment.";

    } catch (error) {
      if (whatsappWindow) whatsappWindow.close();

      console.error("Booking error:", error);

      err.textContent =
        error.message || "We couldn't save your booking. Please try again.";

    } finally {
      bookButton.disabled = false;
      bookButton.textContent = "Book tickets 🎟️";
    }
  };

  days();
  sync();

  /* LIVE FESTIVAL COUNTDOWN */
  var eventDate = new Date(
    "2026-12-15T09:00:00+03:00"
  ).getTime();

  var countdown = $("countdown");
  var cdDays = $("cd-days");
  var cdHours = $("cd-hours");
  var cdMinutes = $("cd-minutes");
  var cdSeconds = $("cd-seconds");
  var cdStatus = $("countdown-status");

  function updateCountdown() {
    if (!countdown || !cdDays || !cdHours ||
        !cdMinutes || !cdSeconds || !cdStatus) {
      console.error("Countdown HTML elements are missing.");
      return;
    }

    var distance = eventDate - Date.now();

    if (distance <= 0) {
      countdown.innerHTML =
        '<div class="countdown-event-message">THE FESTIVAL IS HERE!</div>';

      cdStatus.texgtContent = "WELCOME TO THE CELEBRATION";
      return;
    }

    var d = Math.floor(distance / 86400000);
    var h = Math.floor((distance / 3600000) % 24);
    var m = Math.floor((distance / 60000) % 60);
    var s = Math.floor((distance / 1000) % 60);

    cdDays.textContent = String(d).padStart(2, "0");
    cdHours.textContent = String(h).padStart(2, "0");
    cdMinutes.textContent = String(m).padStart(2, "0");
    cdSeconds.textContent = String(s).padStart(2, "0");
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

})();
