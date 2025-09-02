// --------- To-Do Functions ----------
async function loadTasks() {
    const res = await fetch("/tasks");
    const tasks = await res.json();
    const list = document.getElementById("taskList");
    list.innerHTML = "";
    tasks.forEach(task => {
        const li = document.createElement("li");
        li.textContent = task.description + (task.completed ? " ✅" : "");
        
        const completeBtn = document.createElement("button");
        completeBtn.textContent = "Complete";
        completeBtn.onclick = () => completeTask(task.id);
        
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.onclick = () => deleteTask(task.id);

        li.appendChild(completeBtn);
        li.appendChild(deleteBtn);
        list.appendChild(li);
    });
}

async function addTaskManual() {
    const input = document.getElementById("taskInput");
    const desc = input.value.trim();
    if (!desc) return;
    await fetch("/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: desc })
    });
    input.value = "";
    loadTasks();
}

async function completeTask(id) {
    await fetch(`/tasks/${id}/complete`, { method: "PUT" });
    loadTasks();
}

async function deleteTask(id) {
    await fetch(`/tasks/${id}`, { method: "DELETE" });
    loadTasks();
}

// Load tasks initially
loadTasks();

// --------- AI Chatbot Function ----------
async function sendChat() {
    const inputEl = document.getElementById("chatInput");
    const chatbox = document.getElementById("chatbox");
    const message = inputEl.value.trim();
    if (!message) return;
    chatbox.innerHTML += `<div><b>You:</b> ${message}</div>`;
    inputEl.value = "";

    try {
        const res = await fetch("/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message })
        });
        const data = await res.json();

        // Always show AI reply
        chatbox.innerHTML += `<div><b>AI:</b> ${data.reply}</div>`;
        chatbox.scrollTop = chatbox.scrollHeight;

        // Only execute functions for !do commands
        if (!message.startsWith("!do")) return;

        let aiResponse;
        try {
            aiResponse = data.ai_response;
        } catch {
            return; // Invalid JSON
        }

        // Ask for confirmation
        let confirmAction = false;
        if (["addTask","completeTask","deleteTask"].includes(aiResponse.function)) {
            confirmAction = confirm(`AI suggests: ${aiResponse.function} with parameters ${JSON.stringify(aiResponse.parameters)}. Execute?`);
        }

        if (!confirmAction) return;

        // Execute function if confirmed
        if (aiResponse.function === "addTask" && aiResponse.parameters?.description) {
            await addTaskManualInput(aiResponse.parameters.description);
        } else if (aiResponse.function === "viewTasks") {
            loadTasks();
        } else if (aiResponse.function === "completeTask" && aiResponse.parameters?.task_id) {
            await completeTask(aiResponse.parameters.task_id);
        } else if (aiResponse.function === "deleteTask" && aiResponse.parameters?.task_id) {
            await deleteTask(aiResponse.parameters.task_id);
        }

    } catch (err) {
        chatbox.innerHTML += `<div><b>AI:</b> Connection error: ${err.message}</div>`;
    }
}

// Helper for AI-add tasks
async function addTaskManualInput(description) {
    await fetch("/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description })
    });
    loadTasks();
}
