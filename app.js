
(function () {
    var PRICES = { regular: 350, vip: 500 };
    var WHATSAPP = "254746580996";

    var type = "regular";
    var qty = 1;
    var busy = false;

    var $ = function (id) {
        return document.getElementById(id);
    };

    function kes(amount) {
        return "KES " + amount.toLocaleString("en-KE");
    }

    function showError(message, success) {
        var err = $("err");
        err.style.color = success ? "#2e7d32" : "";
        err.textContent = message;
    }

    function generateReference() {
        var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var bytes = new Uint8Array(8);

        crypto.getRandomValues(bytes);

        var code = "";

        for (var i = 0; i < bytes.length; i++) {
            code += chars[bytes[i] % chars.length];
        }

        return "KU-" + code;
    }

    function days() {
        var eventDate = new Date(2026, 11, 15);
        var today = new Date();

        eventDate.setHours(0, 0, 0, 0);
        today.setHours(0, 0, 0, 0);

        var remaining = Math.ceil(
            (eventDate - today) / 86400000
        );

        if ($("days")) {
            $("days").textContent =
                remaining > 0 ? remaining + " days to go" :
                remaining === 0 ? "It's today!" :
                "Event passed";
        }
    }

    function sync() {
        $("t-regular").className =
            "type" + (type === "regular" ? " sel" : "");

        $("t-vip").className =
            "type" + (type === "vip" ? " sel" : "");

        $("qty").textContent = qty;

        $("total").textContent = kes(
            PRICES[type] * qty
        );
    }

    function showBooking(reference, total) {
        $("tickets").innerHTML =
            '<div class="empty">' +
            '<h3>Booking received! 🎉</h3>' +
            '<p>Your booking has been saved.</p>' +
            '<p><strong>Reference: ' + reference + '</strong></p>' +
            '<p>Total: ' + kes(total) + '</p>' +
            '<p>Status: Awaiting payment verification</p>' +
            '<p>Keep your booking reference safe.</p>' +
            '</div>';

        $("tickets").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    $("t-regular").onclick = function () {
        if (busy) return;
        type = "regular";
        sync();
    };

    $("t-vip").onclick = function () {
        if (busy) return;
        type = "vip";
        sync();
    };

    $("minus").onclick = function () {
        if (busy) return;

        if (qty > 1) {
            qty--;
            sync();
        }
    };

    $("plus").onclick = function () {
        if (busy) return;

        if (qty < 10) {
            qty++;
            sync();
        }
    };

    $("book").onclick = async function (event) {
        if (event) event.preventDefault();

        if (busy) return;

        var name = $("name").value.trim();
        var phone = $("phone").value.replace(/[\s-]/g, "");
        var email = $("email").value.trim();

        showError("");

        // Validate customer name
        if (name.length < 2) {
            showError("Enter your full name.");
            return;
        }

        // Validate Kenyan phone number
        if (!/^(\+?254|0)[17]\d{8}$/.test(phone)) {
            showError("Enter a valid Kenyan phone number.");
            return;
        }

        // Validate email if provided
        if (email && !/^\S+@\S+\.\S+$/.test(email)) {
            showError("That email doesn't look right.");
            return;
        }

        // Check quantity
        if (qty < 1 || qty > 10) {
            showError("Select between 1 and 10 tickets.");
            return;
        }

        // Check Supabase connection
        if (!window.db) {
            showError("Booking system unavailable. Please try again.");
            console.error("Supabase client not found.");
            return;
        }

        var total = PRICES[type] * qty;
        var reference = generateReference();

        busy = true;
        $("book").disabled = true;
        $("book").textContent = "Saving booking...";

        try {
            var booking = {
                booking_reference: reference,
                customer_name: name,
                customer_phone: phone,
                customer_email: email || null,
                regular_quantity: type === "regular" ? qty : 0,
                vip_quantity: type === "vip" ? qty : 0
            };

            // Save booking to Supabase.
            // Do not use .select(): public users have no SELECT permission.
            var result = await window.db
                .from("bookings")
                .insert(booking);

            if (result.error) {
                throw result.error;
            }

            showError(
                "Booking saved! Reference: " + reference,
                true
            );

            showBooking(reference, total);

            // Prepare WhatsApp message
            var message =
                "Hello! I have made a booking for Maasai CultureFest.\n\n" +
                "Name: " + name + "\n" +
                "Phone: " + phone + "\n" +
                "Booking Reference: " + reference + "\n" +
                "Ticket Type: " + type.toUpperCase() + "\n" +
                "Quantity: " + qty + "\n" +
                "Total: " + kes(total) + "\n\n" +
                "Please guide me on payment.";

            var whatsappURL =
                "https://wa.me/" + WHATSAPP +
                "?text=" + encodeURIComponent(message);

            $("book").textContent = "Opening WhatsApp...";

            // Redirect customer to WhatsApp
            window.location.href = whatsappURL;

        } catch (error) {
            console.error("Booking error:", error);

            showError(
                "Booking failed: " +
                (error.message || "Please try again.")
            );

            busy = false;
            $("book").disabled = false;
            $("book").textContent = "Book Tickets";
        }
    };

    // Old local ticket verification is no longer valid.
    // Payment verification must happen through the admin system.
    $("verify").onclick = function (event) {
        if (event) event.preventDefault();

        $("vres").textContent =
            "Ticket verification will be available after payment is confirmed.";
    };

    days();
    sync();

})();
