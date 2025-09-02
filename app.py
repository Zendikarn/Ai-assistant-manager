import os
import json
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from openai import OpenAI
from dotenv import load_dotenv

# ---------- Load environment ----------
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))

app = Flask(__name__)
CORS(app)

# ---------- OpenAI client ----------
api_key = os.getenv("OPENAI_API_KEY")
if not api_key:
    raise ValueError("❌ OPENAI_API_KEY not found. Please check your .env file.")
client = OpenAI(api_key=api_key)

# ---------- In-memory task store ----------
tasks = {}
task_id_counter = 1

# ---------- Frontend route ----------
@app.route('/')
def home():
    return render_template('index.html')

# ---------- To-Do API ----------
@app.route('/tasks', methods=['GET'])
def get_tasks():
    return jsonify(list(tasks.values())), 200

@app.route('/tasks', methods=['POST'])
def add_task():
    global task_id_counter
    data = request.get_json()
    description = data.get('description', '').strip()
    if not description:
        return jsonify({"error": "Description is required"}), 400
    task = {"id": task_id_counter, "description": description, "completed": False}
    tasks[task_id_counter] = task
    task_id_counter += 1
    return jsonify(task), 201

@app.route('/tasks/<int:id>/complete', methods=['PUT'])
def complete_task(id):
    task = tasks.get(id)
    if not task:
        return jsonify({"error": "Task not found"}), 404
    task['completed'] = True
    return jsonify(task), 200

@app.route('/tasks/<int:id>', methods=['DELETE'])
def delete_task(id):
    if id not in tasks:
        return jsonify({"error": "Task not found"}), 404
    tasks.pop(id)
    return jsonify({"message": "Task deleted"}), 200

# ---------- AI Chatbot Endpoint ----------
@app.route('/chat', methods=['POST'])
def chat():
    data = request.get_json() or {}
    user_input = data.get("message", "").strip()
    if not user_input:
        return jsonify({"reply": "Please enter a message."})

    system_prompt = """
You are an AI assistant for a To-Do List app.
Rules:
1. If the user's message starts with '!do', respond ONLY with JSON in this exact format:
   {"function": "<function_name>", "parameters": {...}}
   Possible function calls: addTask(description), viewTasks(), completeTask(task_id), deleteTask(task_id)
2. If the user's message does NOT start with '!do', respond like a normal conversational chatbot in plain text.
3. Do NOT add extra text outside JSON when responding to '!do' commands.
"""

    try:
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_input}
            ],
            temperature=0.7
        )

        ai_text = response.choices[0].message.content.strip()

        ai_json = {}
        if user_input.startswith("!do"):
            try:
                ai_json = json.loads(ai_text)
            except json.JSONDecodeError:
                ai_json = {"function": "viewTasks", "parameters": {}}
                ai_text = json.dumps(ai_json)

        return jsonify({"reply": ai_text, "ai_response": ai_json})

    except Exception as e:
        fallback = {"function": "viewTasks", "parameters": {}}
        return jsonify({"reply": "Sorry, something went wrong.", "ai_response": fallback})

# ---------- Run Server ----------
if __name__ == '__main__':
    print(f"DEBUG: API Key loaded? {'Yes' if api_key else 'No'}")
    app.run(debug=True)
