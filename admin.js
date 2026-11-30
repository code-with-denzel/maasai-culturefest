(function () {
  const $ = (id) => document.getElementById(id);
  const money = (n) => "KES " + Number(n || 0).toLocaleString("en-KE");
  let bookings = [];
  let tickets = [];
  let activities = [];
  let currentUser = null;
  let qrScanner = null;

  function message(id, text, good) {
    const node = $(id);
    node.textContent = text || "";
    node.style.color = good ? "#24744a" : "#8e382b";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  function showLogin() {
    $("loginView").hidden = false;
    $("dashboardView").hidden = true;
  }

  function showDashboard() {
    $("loginView").hidden = true;
    $("dashboardView").hidden = false;
    $("adminIdentity").textContent = currentUser ? currentUser.email : "";
  }

  async function verifyAdmin(user) {
    const { data, error } = await window.db
      .from("admin_users")
      .select("user_id, active")
      .eq("user_id", user.id)
      .eq("active", true)
      .maybeSingle();
    if (error) throw error;
    return !!data;
  }

  
async function loadDashboard() {
  message("dashboardMessage", "Loading dashboard…", true);

  const [bookingResult, ticketResult, activityResult] =
    await Promise.all([
      window.db.from("bookings")
        .select("id, booking_reference, customer_name, customer_phone, customer_email, regular_quantity, vip_quantity, total_amount, status, created_at, payment_reference, ticket_access_token")
        .order("created_at", { ascending: false }),

      window.db.from("tickets")
        .select("id, booking_id, ticket_code, ticket_type, price, status, created_at, checked_in_at")
        .order("created_at", { ascending: false })
        .limit(150),

      window.db.from("admin_activity_log")
        .select("id, admin_email, action, booking_id, ticket_code, details, created_at")
        .order("created_at", { ascending: false })
        .limit(100)
    ]);

  if (bookingResult.error) throw bookingResult.error;
  if (ticketResult.error) throw ticketResult.error;
  if (activityResult.error) throw activityResult.error;

  bookings = bookingResult.data || [];
  tickets = ticketResult.data || [];
  activities = activityResult.data || [];

  renderStats();
  renderBookings();
  renderTickets();
  renderActivity();

  message("dashboardMessage", "Dashboard updated.", true);
}


  function renderStats() {
    const confirmed = bookings.filter((b) => b.status === "confirmed");
    const pending = bookings.filter((b) => b.status === "pending_payment");
    const revenue = confirmed.reduce((sum, b) => sum + Number(b.total_amount || 0), 0);
    $("statBookings").textContent = bookings.length;
    $("statPending").textContent = pending.length;
    $("statConfirmed").textContent = confirmed.length;
    $("statRevenue").textContent = money(revenue);
  }



  function getWhatsAppNumber(phone) {
  let number = String(phone || "").replace(/\D/g, "");

  if (number.startsWith("0")) {
    number = "254" + number.slice(1);
  } else if (number.startsWith("7") || number.startsWith("1")) {
    number = "254" + number;
  }

  return number;
}
  function renderBookings() {
    const query = $("searchInput").value.trim().toLowerCase();
    const status = $("statusFilter").value;
    const filtered = bookings.filter((b) => {
      const matchesStatus = status === "all" || b.status === status;
      const haystack = [b.booking_reference, b.customer_name, b.customer_phone, b.customer_email].join(" ").toLowerCase();
      return matchesStatus && haystack.includes(query);
    });
    if (!filtered.length) {
      $("bookingRows").innerHTML = '<tr><td colspan="7" class="empty">No matching bookings.</td></tr>';
      return;
    }
    $("bookingRows").innerHTML = filtered.map((b) => {
      const qty = Number(b.regular_quantity || 0) + Number(b.vip_quantity || 0);
      const mix = [b.regular_quantity ? `${b.regular_quantity} Regular` : "", b.vip_quantity ? `${b.vip_quantity} VIP` : ""].filter(Boolean).join(" · ");
      const created = b.created_at ? new Date(b.created_at).toLocaleString() : "—";
      let actions = "—";

if (b.status === "pending_payment") {
  actions = `
    <div class="row-actions">
      <button class="mini confirm" data-action="confirm"
        data-id="${escapeHtml(b.id)}">Confirm payment</button>
      <button class="mini cancel" data-action="cancel"
        data-id="${escapeHtml(b.id)}">Cancel</button>
    </div>`;
}

if (b.status === "confirmed") {
  const ticketUrl = b.ticket_access_token
  ? `https://maasaiculturefest.netlify.app/my-ticket.html?token=${encodeURIComponent(b.ticket_access_token)}`
  : "";

  const phone = getWhatsAppNumber(b.customer_phone);

  const whatsappMessage =
    `Hello ${b.customer_name}, your Maasai CultureFest payment has been confirmed! Your tickets are ready. View and download them here: ${ticketUrl}`;

  const whatsappUrl =
    `https://wa.me/${phone}?text=${encodeURIComponent(whatsappMessage)}`;

  actions = `
    <span class="subline">
      Receipt: ${escapeHtml(b.payment_reference || "—")}
    </span>
    ${
      ticketUrl
        ? `<a class="mini confirm"
             href="${whatsappUrl}"
             target="_blank"
             rel="noopener"
             style="display:inline-block;text-decoration:none;margin-top:8px;">
             WhatsApp Ticket
           </a>`
        : `<span class="subline">Ticket link unavailable</span>`
    }`;
}
      return `<tr>
        <td><strong>${escapeHtml(b.booking_reference)}</strong><span class="subline">${escapeHtml(b.id)}</span></td>
        <td><strong>${escapeHtml(b.customer_name)}</strong><span class="subline">${escapeHtml(b.customer_phone)}${b.customer_email ? " · " + escapeHtml(b.customer_email) : ""}</span></td>
        <td>${qty}<span class="subline">${escapeHtml(mix)}</span></td>
        <td>${money(b.total_amount)}</td>
        <td><span class="status ${escapeHtml(b.status)}">${escapeHtml(b.status.replace("_", " "))}</span></td>
        <td>${escapeHtml(created)}</td><td>${actions}</td>
      </tr>`;
    }).join("");
  }

  function renderTickets() {
    if (!tickets.length) {
      $("ticketRows").innerHTML = '<tr><td colspan="6" class="empty">No tickets issued yet. Confirm a verified payment to issue tickets.</td></tr>';
      return;
    }
    $("ticketRows").innerHTML = tickets.map((t, index) => {
      const booking = bookings.find((b) => b.id === t.booking_id);
      const ref = booking ? booking.booking_reference : "—";
      const created = t.created_at ? new Date(t.created_at).toLocaleString() : "—";
      return `<tr><td><strong>${escapeHtml(t.ticket_code)}</strong></td><td>${escapeHtml(ref)}</td><td>${escapeHtml(t.ticket_type.toUpperCase())}</td><td><span class="status ${t.status === "used" ? "confirmed" : "pending_payment"}">${escapeHtml(t.status)}</span></td><td>${escapeHtml(created)}</td><td class="qr-cell"><div class="qr" id="qr-${index}"></div></td></tr>`;
    }).join("");
    tickets.forEach((t, index) => {
      const target = $("qr-" + index);
      if (target && window.QRCode) new QRCode(target, { text: t.ticket_code, width: 58, height: 58, correctLevel: QRCode.CorrectLevel.M });
    });
  }


function renderActivity() {
  const rows = $("activityRows");

  if (!activities.length) {
    rows.innerHTML =
      '<tr><td colspan="5" class="empty">No admin activity recorded yet.</td></tr>';
    return;
  }

  const actionNames = {
    payment_confirmed: "Payment confirmed",
    ticket_issued: "Ticket issued",
    ticket_checked_in: "Attendee checked in",
    booking_cancelled: "Booking cancelled"
  };

  rows.innerHTML = activities.map((activity) => {
    const booking = bookings.find(
      (b) => b.id === activity.booking_id
    );

    const reference = booking
      ? booking.booking_reference
      : (activity.details?.booking_reference || "—");

    const admin = activity.admin_email || "Unknown admin";

    const action =
      actionNames[activity.action] || activity.action;

    const date = activity.created_at
      ? new Date(activity.created_at).toLocaleString()
      : "—";

    return `
      <tr>
        <td><strong>${escapeHtml(admin)}</strong></td>
        <td>${escapeHtml(action)}</td>
        <td>${escapeHtml(reference)}</td>
        <td>${escapeHtml(activity.ticket_code || "—")}</td>
        <td>${escapeHtml(date)}</td>
      </tr>
    `;
  }).join("");
}


  async function handleBookingAction(action, bookingId) {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    if (action === "confirm") {
      const receipt = window.prompt("Enter the M-Pesa transaction code after verifying the payment:");
      if (!receipt || !receipt.trim()) return;
      if (!window.confirm(`Confirm KES ${booking.total_amount} received for ${booking.booking_reference}? This will issue the tickets.`)) return;
      message("dashboardMessage", "Confirming payment and issuing tickets…", true);
      const { error } = await window.db.rpc("confirm_booking", {
        p_booking_id: bookingId,
        p_payment_reference: receipt.trim()
      });
      if (error) throw error;
      await loadDashboard();
      message("dashboardMessage", `Payment confirmed for ${booking.booking_reference}; tickets issued.`, true);
    } else if (action === "cancel") {
      if (!window.confirm(`Cancel pending booking ${booking.booking_reference}?`)) return;
      const { error } = await window.db.rpc("cancel_booking", { p_booking_id: bookingId });
      if (error) throw error;
      await loadDashboard();
      message("dashboardMessage", `Booking ${booking.booking_reference} cancelled.`, true);
    }
  }

  async function checkInCode(code) {
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode) return;
    $("checkinResult").textContent = "Checking…";
    const { data, error } = await window.db.rpc("check_in_ticket", { p_ticket_code: cleanCode });
    if (error) {
      $("checkinResult").textContent = "Not checked in: " + error.message;
      $("checkinResult").style.color = "#8e382b";
      return;
    }
    $("checkinResult").textContent = `✓ ${data.ticket_code} checked in (${data.ticket_type.toUpperCase()}).`;
    $("checkinResult").style.color = "#24744a";
    $("ticketCodeInput").value = "";
    await loadDashboard();
  }

  async function handleCheckin(event) {
    event.preventDefault();
    await checkInCode($("ticketCodeInput").value);
  }

  async function startScanner() {
    if (!window.Html5Qrcode) throw new Error("QR scanner library did not load. Refresh and try again.");
    if (!qrScanner) qrScanner = new Html5Qrcode("qrReader");
    $("qrReader").hidden = false;
    $("startScanner").disabled = true;
    $("stopScanner").disabled = false;
    try {
      await qrScanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        async (decodedText) => {
          try {
            await qrScanner.stop();
            $("startScanner").disabled = false;
            $("stopScanner").disabled = true;
            await checkInCode(decodedText);
          } catch (error) {
            $("checkinResult").textContent = error.message;
            $("checkinResult").style.color = "#8e382b";
          }
        },
        () => {}
      );
    } catch (error) {
      $("startScanner").disabled = false;
      $("stopScanner").disabled = true;
      throw new Error("Could not open camera. Allow camera access and use the secure Netlify URL. " + error.message);
    }
  }

  async function stopScanner() {
    if (qrScanner && qrScanner.isScanning) await qrScanner.stop();
    $("startScanner").disabled = false;
    $("stopScanner").disabled = true;
  }

  async function start() {
    if (!window.db) {
      message("loginMessage", "Supabase did not load. Check supabase.js and script order.");
      return;
    }
    const { data: { session } } = await window.db.auth.getSession();
    if (!session) { showLogin(); return; }
    currentUser = session.user;
    try {
      if (!(await verifyAdmin(currentUser))) {
        await window.db.auth.signOut();
        currentUser = null;
        showLogin();
        message("loginMessage", "This account is not authorised as an administrator.");
        return;
      }
      showDashboard();
      await loadDashboard();
    } catch (error) {
      showLogin();
      message("loginMessage", error.message || "Could not verify administrator access.");
    }
  }

  $("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("loginButton");
    button.disabled = true;
    button.textContent = "Signing in…";
    message("loginMessage", "");
    try {
      const { data, error } = await window.db.auth.signInWithPassword({
        email: $("email").value.trim(),
        password: $("password").value
      });
      if (error) throw error;
      currentUser = data.user;
      if (!(await verifyAdmin(currentUser))) {
        await window.db.auth.signOut();
        currentUser = null;
        throw new Error("This account is not on the administrator allow-list.");
      }
      showDashboard();
      await loadDashboard();
    } catch (error) {
      message("loginMessage", error.message || "Sign in failed.");
    } finally {
      button.disabled = false;
      button.textContent = "Sign in";
    }
  });

  $("logoutButton").addEventListener("click", async () => {
    await window.db.auth.signOut();
    currentUser = null;
    showLogin();
    message("loginMessage", "You have signed out.", true);
  });
  $("refreshButton").addEventListener("click", () => loadDashboard().catch((e) => message("dashboardMessage", e.message)));
  $("searchInput").addEventListener("input", renderBookings);
  $("statusFilter").addEventListener("change", renderBookings);
  $("bookingRows").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    handleBookingAction(button.dataset.action, button.dataset.id).catch((e) => message("dashboardMessage", e.message));
  });
  $("checkinForm").addEventListener("submit", (event) => handleCheckin(event).catch((e) => {
    $("checkinResult").textContent = e.message;
    $("checkinResult").style.color = "#8e382b";
  }));
  $("startScanner").addEventListener("click", () => startScanner().catch((e) => {
    $("checkinResult").textContent = e.message;
    $("checkinResult").style.color = "#8e382b";
  }));
  $("stopScanner").addEventListener("click", () => stopScanner().catch((e) => {
    $("checkinResult").textContent = e.message;
    $("checkinResult").style.color = "#8e382b";
  }));
  $("refreshActivity").addEventListener("click", () =>
  loadDashboard().catch((e) =>
    message("dashboardMessage", e.message)
  ));

  start().catch((error) => {
    showLogin();
    message("loginMessage", error.message || "Could not initialise admin dashboard.");
  });
})();
