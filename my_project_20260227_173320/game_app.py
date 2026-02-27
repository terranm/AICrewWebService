
import os
from flask import Flask, render_template

app = Flask(__name__)

@app.route('/')
def index():
    """메인 게임 페이지를 렌더링합니다."""
    return render_template('index.html')

if __name__ == '__main__':
    # Heroku 또는 다른 클라우드 환경에서 동적으로 포트를 할당받기 위한 설정입니다.
    # 로컬에서 실행할 경우 기본값으로 5000번 포트를 사용합니다.
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
