from flask import Flask, render_template

app = Flask(__name__)

@app.route('/')
def index():
    """기획서 메인 페이지를 렌더링합니다."""
    return render_template('index.html')

if __name__ == '__main__':
    app.run(debug=True, port=5001)
