import os
from flask import Flask, request, jsonify
from flask_cors import CORS
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

def get_db_connection():
    try:
        conn = psycopg2.connect(
            host=os.getenv('DB_HOST', '127.0.0.1'),
            database=os.getenv('DB_NAME', 'postgres'),
            user=os.getenv('DB_USER', 'postgres'),
            password=os.getenv('DB_PASSWORD', 'password'),
            port=os.getenv('DB_PORT', '5432')
        )
        return conn
    except Exception as e:
        print(f"Error connecting to the database: {e}")
        return None

@app.route('/notes', methods=['GET'])
def get_notes():
    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Database connection failed"}), 500
    
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        cur.execute('SELECT * FROM notepad WHERE isDelete = FALSE ORDER BY inserted_at DESC')
        notes = cur.fetchall()
        cur.close()
        conn.close()
        # Convert datetime objects to string for JSON serialization
        for note in notes:
            if note.get('inserted_at'):
                note['inserted_at'] = note['inserted_at'].isoformat()
            if note.get('updated_at'):
                note['updated_at'] = note['updated_at'].isoformat()
        return jsonify(notes)
    except Exception as e:
        print(f"Error fetching notes: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/notes', methods=['POST'])
def create_note():
    data = request.json
    title = data.get('title', '')
    body = data.get('body', '')
    
    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Database connection failed"}), 500

    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        cur.execute(
            'INSERT INTO notepad (title, body) VALUES (%s, %s) RETURNING id, inserted_at, updated_at',
            (title, body)
        )
        new_note = cur.fetchone()
        conn.commit()
        cur.close()
        conn.close()
        
        if new_note.get('inserted_at'):
            new_note['inserted_at'] = new_note['inserted_at'].isoformat()
        if new_note.get('updated_at'):
            new_note['updated_at'] = new_note['updated_at'].isoformat()
        
        return jsonify({
            "id": new_note['id'],
            "title": title,
            "body": body,
            "inserted_at": new_note['inserted_at'],
            "updated_at": new_note['updated_at'],
            "isDelete": False
        }), 201
    except Exception as e:
        print(f"Error creating note: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/notes/<int:note_id>', methods=['PUT'])
def update_note(note_id):
    data = request.json
    title = data.get('title', '')
    body = data.get('body', '')

    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Database connection failed"}), 500

    try:
        cur = conn.cursor()
        cur.execute(
            "UPDATE notepad SET title = %s, body = %s, updated_at = timezone('utc'::text, now()) WHERE id = %s AND isDelete = FALSE",
            (title, body, note_id)
        )
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({"message": "Note updated successfully"}), 200
    except Exception as e:
        print(f"Error updating note: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/notes/<int:note_id>', methods=['DELETE'])
def delete_note(note_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Database connection failed"}), 500

    try:
        cur = conn.cursor()
        cur.execute("UPDATE notepad SET isDelete = TRUE, updated_at = timezone('utc'::text, now()) WHERE id = %s", (note_id,))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({"message": "Note deleted successfully"}), 200
    except Exception as e:
        print(f"Error deleting note: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/notes/deleted', methods=['GET'])
def get_deleted_notes():
    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Database connection failed"}), 500
    
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        cur.execute('SELECT * FROM notepad WHERE isDelete = TRUE ORDER BY inserted_at DESC')
        notes = cur.fetchall()
        cur.close()
        conn.close()
        for note in notes:
            if note.get('inserted_at'):
                note['inserted_at'] = note['inserted_at'].isoformat()
            if note.get('updated_at'):
                note['updated_at'] = note['updated_at'].isoformat()
        return jsonify(notes)
    except Exception as e:
        print(f"Error fetching deleted notes: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/notes/<int:note_id>/restore', methods=['PUT'])
def restore_note(note_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Database connection failed"}), 500

    try:
        cur = conn.cursor()
        cur.execute("UPDATE notepad SET isDelete = FALSE, updated_at = timezone('utc'::text, now()) WHERE id = %s", (note_id,))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({"message": "Note restored successfully"}), 200
    except Exception as e:
        print(f"Error restoring note: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/notes/<int:note_id>/permanent', methods=['DELETE'])
def permanent_delete_note(note_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({"error": "Database connection failed"}), 500

    try:
        cur = conn.cursor()
        cur.execute('DELETE FROM notepad WHERE id = %s', (note_id,))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({"message": "Note permanently deleted"}), 200
    except Exception as e:
        print(f"Error permanently deleting note: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    # When deployed to Cloud Run or App Engine, port is provided by PORT env var
    port = int(os.environ.get('PORT', 3000))
    app.run(host='0.0.0.0', port=port)
