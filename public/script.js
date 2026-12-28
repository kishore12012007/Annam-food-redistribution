function showDonationForm() {
    const form = document.getElementById("donationForm");

    form.style.display = "block";

    form.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

const foodForm = document.getElementById("foodForm");

if (foodForm) {

    foodForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const donorId = localStorage.getItem("user_id");
        const donorRole = localStorage.getItem("user_role");

        if (!donorId || donorRole !== "Donor") {
            alert("Please login as a donor first.");
            window.location.href = "login.html";
            return;
        }

        const donationData = {
            donor_id: donorId,
            food_name: document.getElementById("foodName").value,
            category: document.getElementById("foodType").value,
            quantity: document.getElementById("quantity").value,
            prepared_time: document.getElementById("preparedTime").value.replace("T", " "),
            expiry_time: document.getElementById("deadline").value.replace("T", " "),
            pickup_location: document.getElementById("pickupLocation").value
        };

        try {

            const response = await fetch("/add-donation", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(donationData)
            });

            const result = await response.json();

            alert(result.message);

                if (response.ok) {
            foodForm.reset();
            loadDonations();
        }

        } catch (error) {
            console.log(error);
            alert("Unable to connect to ANNAM server.");
        }

    });

}

async function loadDonations() {

    const donorId = localStorage.getItem("user_id");
    const donationCards = document.getElementById("donationCards");

    if (!donationCards || !donorId) {
        return;
    }

    try {

        const response = await fetch(`/my-donations/${donorId}`);
        const donations = await response.json();

        if (donations.length === 0) {
            donationCards.textContent = "No donations published yet.";
            return;
        }

        donationCards.innerHTML = "";

        donations.forEach(donation => {

            const card = document.createElement("div");
            card.className = "donation-card";

            const name = document.createElement("h3");
            name.textContent = donation.food_name;

            const category = document.createElement("p");
            category.textContent = "Category: " + donation.category;

            const quantity = document.createElement("p");
            quantity.textContent = "Quantity: " + donation.quantity;

            const prepared = document.createElement("p");
            prepared.textContent = "Prepared: " + new Date(donation.prepared_time).toLocaleString();

            const expiry = document.createElement("p");
            expiry.textContent = "Consume Before: " + new Date(donation.expiry_time).toLocaleString();

            const location = document.createElement("p");
            location.textContent = "Pickup: " + donation.pickup_location;

            const status = document.createElement("p");
            status.textContent = "Status: " + donation.status;
            
            
const deleteBtn = document.createElement("button");

deleteBtn.textContent = "Delete Donation";

deleteBtn.addEventListener("click", async function() {

    const confirmDelete = confirm("Are you sure you want to delete this donation?");

    if (!confirmDelete) {
        return;
    }

    try {

        const response = await fetch(`/delete-donation/${donation.donation_id}`, {
            method: "DELETE",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                donor_id: localStorage.getItem("user_id")
            })
        });

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadDonations();
        }

    } catch (error) {
        console.log(error);
        alert("Unable to delete donation.");
    }

});
        card.append(name, category, quantity, prepared, expiry, location, status, deleteBtn);
            donationCards.appendChild(card);

        });

    } catch (error) {
        console.log(error);
        donationCards.textContent = "Unable to load donations.";
    }
}
if (document.getElementById("donationCards")) {
    loadDonations();
}

async function loadAvailableDonations() {

    const donationList = document.getElementById("ngoFoodCards");

    if (!donationList) {
        return;
    }

    try {

        const response = await fetch("/available-donations");
        const donations = await response.json();

        if (donations.length === 0) {
            donationList.textContent = "No food donations available.";
            return;
        }

        donationList.innerHTML = "";

        donations.forEach(donation => {

            const card = document.createElement("div");
            card.className = "donation-card";

            const name = document.createElement("h3");
            name.textContent = donation.food_name;

            const category = document.createElement("p");
            category.textContent = "Category: " + donation.category;

            const quantity = document.createElement("p");
            quantity.textContent = "Quantity: " + donation.quantity;

            const donor = document.createElement("p");
            donor.textContent = "Donor: " + donation.donor_name;

            const location = document.createElement("p");
            location.textContent = "Pickup Location: " + donation.pickup_location;

            const status = document.createElement("p");
            status.textContent = "Status: " + donation.status;
            const requestBtn = document.createElement("button");

requestBtn.textContent = "Request Food";

requestBtn.addEventListener("click", async function() {

    const ngoId = localStorage.getItem("user_id");
    const ngoRole = localStorage.getItem("user_role");

    if (!ngoId || ngoRole !== "NGO") {
        alert("Please login as an NGO.");
        window.location.href = "login.html";
        return;
    }

    try {

        const response = await fetch("/request-donation", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                donation_id: donation.donation_id,
                ngo_id: ngoId
            })
        });

        const result = await response.json();

        alert(result.message);

    } catch (error) {
        console.log(error);
        alert("Unable to connect to ANNAM server.");
    }

});


        card.append(name, category, quantity, donor, location, status, requestBtn);

            donationList.appendChild(card);

        });

    } catch (error) {
        console.log(error);
        donationList.textContent = "Unable to load available donations.";
    }
}
if (document.getElementById("ngoFoodCards")) {
    loadAvailableDonations();
}

async function loadDonorRequests() {

    const requestList = document.getElementById("donorRequestCards");

    if (!requestList) {
        return;
    }

    const donorId = localStorage.getItem("user_id");

    try {

        const response = await fetch(`/donor-requests/${donorId}`);
        const requests = await response.json();

        if (requests.length === 0) {
            requestList.textContent = "No NGO requests received yet.";
            return;
        }

        requestList.innerHTML = "";

        requests.forEach(request => {

            const card = document.createElement("div");
            card.className = "donation-card";

            const food = document.createElement("h3");
            food.textContent = request.food_name;

            const ngo = document.createElement("p");
            ngo.textContent = "Requested by: " + request.ngo_name;

            const status = document.createElement("p");
            status.textContent = "Request Status: " + request.status;

const acceptBtn = document.createElement("button");
acceptBtn.textContent = "Accept Request";

acceptBtn.addEventListener("click", function() {
    updateRequest(request.request_id, "Accepted");
});


const rejectBtn = document.createElement("button");
rejectBtn.textContent = "Reject Request";

rejectBtn.addEventListener("click", function() {
    updateRequest(request.request_id, "Rejected");
});

           card.append(food, ngo, status, acceptBtn, rejectBtn);

            requestList.appendChild(card);

        });

    } catch (error) {
        console.log(error);
        requestList.textContent = "Unable to load NGO requests.";
    }
}
if (document.getElementById("donorRequestCards")) {
    loadDonorRequests();
}

async function updateRequest(requestId, newStatus) {

    const confirmAction = confirm(
        "Are you sure you want to " + newStatus.toLowerCase() + " this request?"
    );

    if (!confirmAction) {
        return;
    }

    try {

        const response = await fetch(`/update-request/${requestId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                status: newStatus
            })
        });

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadDonorRequests();
        }

    } catch (error) {
        console.log(error);
        alert("Unable to update request.");
    }
}

// ADMIN DASHBOARD STATISTICS

async function loadAdminStats() {

    try {

        const response = await fetch('/admin-stats');
        const data = await response.json();

        document.getElementById('adminTotal').textContent =
            data.totalDonations;

        document.getElementById('adminPending').textContent =
            data.pendingRequests;

        document.getElementById('adminAccepted').textContent =
            data.acceptedRequests;

        document.getElementById('adminCollected').textContent =
            data.collectedDonations;
        
        document.getElementById('adminUsersCount').textContent =
             data.totalUsers;    
    } catch (error) {

        console.error("Unable to load admin statistics:", error);

    }

}

if (document.getElementById('adminTotal')) {
    loadAdminStats();
}

// ADMIN DASHBOARD - LOAD ALL DONATIONS

async function loadAdminDonations() {

    try {

        const response = await fetch('/admin-donations');
        const donations = await response.json();

        const container = document.getElementById('adminDonations');

        container.innerHTML = '';

        if (donations.length === 0) {
            container.textContent = 'No donations found.';
            return;
        }

        donations.forEach(donation => {

            const card = document.createElement('div');
            card.className = 'admin-donation-card';

            const heading = document.createElement('h3');
            heading.textContent = donation.food_name;

            const details = document.createElement('p');
            details.textContent =
                `Category: ${donation.category}`;

            const quantity = document.createElement('p');
            quantity.textContent =
                `Quantity: ${donation.quantity}`;

            const donor = document.createElement('p');
            donor.textContent =
                `Donor: ${donation.donor_name}`;

            const location = document.createElement('p');
            location.textContent =
                `Pickup Location: ${donation.pickup_location}`;

            const status = document.createElement('p');
            status.textContent =
                `Status: ${donation.status}`;
            
// Status selection
const statusSelect = document.createElement('select');

statusSelect.innerHTML = `
    <option value="Available">Available</option>
    <option value="Reserved">Reserved</option>
    <option value="Collected">Collected</option>
`;

statusSelect.value = donation.status;

// Update button
const updateButton = document.createElement('button');

updateButton.textContent = 'Update Status';

updateButton.addEventListener('click', async function () {
console.log("Update Status button clicked!");
    try {

        const response = await fetch(
            `/admin-update-donation/${donation.donation_id}`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    status: statusSelect.value
                })
            }
        );

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadAdminDonations();
            loadAdminStats();
        }

    } catch (error) {

        console.error(error);
        alert('Unable to update donation status.');

    }

});

            card.append(
                heading,
                details,
                quantity,
                donor,
                location,
                status,
                statusSelect,
                updateButton
            );

            container.appendChild(card);

        });

    } catch (error) {

        console.error('Unable to load donations:', error);

    }

}

if (document.getElementById('adminDonations')) {
    loadAdminDonations();
}

// ADMIN DASHBOARD - LOAD NGO REQUESTS

async function loadAdminRequests() {

    try {

        const response = await fetch('/admin-requests');
        const requests = await response.json();

        const container = document.getElementById('adminRequests');

        container.innerHTML = '';

        if (requests.length === 0) {
            container.textContent = 'No NGO requests found.';
            return;
        }

        requests.forEach(request => {

            const card = document.createElement('div');
            card.className = 'admin-request-card';

            const heading = document.createElement('h3');
            heading.textContent = request.food_name;

            const ngo = document.createElement('p');
            ngo.textContent = `NGO: ${request.ngo_name}`;

            const quantity = document.createElement('p');
            quantity.textContent = `Quantity: ${request.quantity}`;

            const requestId = document.createElement('p');
            requestId.textContent = `Request ID: ${request.request_id}`;

            const status = document.createElement('p');
            status.textContent = `Status: ${request.status}`;

            card.append(heading, ngo, quantity, requestId, status);

            container.appendChild(card);

        });

    } catch (error) {

        console.error('Unable to load NGO requests:', error);

    }

}

if (document.getElementById('adminRequests')) {
    loadAdminRequests();
}
