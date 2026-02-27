import os
import sys
import re
import random
import socket
import signal
import threading
import subprocess
import streamlit as st
from datetime import datetime
from crewai import Agent, Task, Crew, LLM
from crewai.tools import tool
from PIL import Image, ImageDraw
from streamlit.runtime.scriptrunner import add_script_run_ctx, get_script_run_ctx

# ==========================================
# 0. 필수 패치 (스레드 충돌 방지 및 실시간 로그)
# ==========================================
original_signal = signal.signal
def patched_signal(signum, handler):
    try: return original_signal(signum, handler)
    except ValueError: pass
signal.signal = patched_signal

class StreamlitLogPrinter:
    def __init__(self, st_container):
        self.st_container = st_container
        self.log_history = []
        self.ansi_escape = re.compile(r'\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])')
        self.main_ctx = get_script_run_ctx()

    def write(self, data):
        if not data.strip(): return
        if get_script_run_ctx() is None and self.main_ctx:
            add_script_run_ctx(threading.current_thread(), self.main_ctx)
            
        clean_data = self.ansi_escape.sub('', data)
        self.log_history.append(clean_data)
        display_text = "".join(self.log_history[-40:])
        try: self.st_container.code(display_text, language="log")
        except Exception: pass
    def flush(self): pass

# 동적 포트 할당기 (비어있는 포트 찾기)
def get_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('', 0))
        return s.getsockname()[1]

# ==========================================
# 1. 웹 페이지 기본 세팅 & API 로그인 (Feature 4)
# ==========================================
st.set_page_config(page_title="AI 게임 개발 스튜디오", page_icon="🎮", layout="wide")
st.title("🎮 AI 크루 게임 스튜디오")

os.environ["OTEL_SDK_DISABLED"] = "true" 
os.environ["CREWAI_TELEMETRY_OPT_OUT"] = "true" 

# 대문: API 키 입력 화면
if "api_key_set" not in st.session_state:
    st.session_state.api_key_set = False

if not st.session_state.api_key_set:
    st.warning("⚠️ 서비스를 시작하려면 개인 Google Gemini API 키가 필요합니다.")
    api_input = st.text_input("🔑 API Key 입력", type="password")
    if st.button("시작하기"):
        if api_input:
            os.environ["GEMINI_API_KEY"] = api_input
            os.environ["GOOGLE_API_KEY"] = api_input
            st.session_state.api_key_set = True
            st.rerun()
        else:
            st.error("API 키를 입력해주세요!")
    st.stop() # 키가 없으면 아래 코드는 실행되지 않음

# 세션 초기화
if "project_folder" not in st.session_state:
    current_time = datetime.now().strftime("%Y%m%d_%H%M%S")
    st.session_state.project_folder = f"my_project_{current_time}"
    os.makedirs(os.path.join(st.session_state.project_folder, "static", "images"), exist_ok=True)
    os.makedirs(os.path.join(st.session_state.project_folder, "output"), exist_ok=True)

if "messages" not in st.session_state:
    st.session_state.messages = []

# ==========================================
# 2. 도구 및 AI 크루 설정 함수 (기억상실 방지 기능 추가)
# ==========================================
def get_ai_crew(user_prompt):
    project_folder = st.session_state.project_folder
    static_img_folder = os.path.join(project_folder, "static", "images")
    
    # 💡 [핵심] 폴더에 이미 기획서가 있다면 '수정 모드'로 인식합니다.
    is_update = os.path.exists(os.path.join(project_folder, "output", "Proposal.txt"))

    @tool("Image Generator Tool")
    def image_gen_tool(prompt: str, filename: str) -> str:
        """설명에 맞는 임시 이미지를 생성합니다."""
        random.seed(prompt)
        img = Image.new('RGB', (300, 300), (random.randint(150,255), random.randint(150,255), random.randint(150,255)))
        ImageDraw.Draw(img).text((10, 140), f"{prompt[:20]}", fill=(50, 50, 50))
        safe_filename = os.path.basename(filename)
        if not safe_filename.lower().endswith(('.png', '.jpg', '.jpeg')): safe_filename += ".png"
        img.save(os.path.join(static_img_folder, safe_filename))
        return f"이미지 생성 완료: static/images/{safe_filename}"

    @tool("File Writer Tool")
    def write_file_tool(filename: str, content: str) -> str:
        """코드를 실제 파일로 저장하거나 덮어씁니다."""
        folder_name = os.path.basename(project_folder)
        if filename.startswith(f"{folder_name}"): filename = filename[len(folder_name)+1:] 
        file_path = os.path.abspath(os.path.join(project_folder, filename))
        if not file_path.startswith(os.path.abspath(project_folder)): return "Error: 경로 이탈"
        os.makedirs(os.path.dirname(file_path), exist_ok=True)
        with open(file_path, 'w', encoding='utf-8') as f: f.write(content)
        return f"[{filename}] 파일 저장 완료!"

    @tool("File Read Tool")
    def read_file_tool(filename: str) -> str:
        """작성된 파일의 내용을 읽어옵니다. 코드를 수정할 때 기존 코드를 확인하세요."""
        folder_name = os.path.basename(project_folder)
        if filename.startswith(f"{folder_name}"): filename = filename[len(folder_name)+1:]
        file_path = os.path.abspath(os.path.join(project_folder, filename))
        try:
            with open(file_path, 'r', encoding='utf-8') as f: return f.read()
        except: return "Error: 파일을 찾을 수 없습니다."

    gemini_llm = LLM(model="gemini/gemini-2.5-pro", temperature=0.5)

    planner = Agent(
        role="시스템 아키텍트", goal="파일 구조와 기획안 작성",
        backstory="최상위 폴더명은 절대 경로에 쓰지 마라.",
        llm=gemini_llm, tools=[read_file_tool, write_file_tool], allow_delegation=False, max_iter=30
    )
    designer = Agent(
        role="UI/UX 디자이너", goal="아름다운 웹 페이지 설계",
        backstory="HTML에 클래스를 잘 붙여라.",
        llm=gemini_llm, tools=[read_file_tool, image_gen_tool, write_file_tool], allow_delegation=False, max_iter=30
    )
    developer = Agent(
        role="파이썬 수석 개발자", goal="기능이 작동하는 실제 코드 작성",
        backstory="""🚨 [가장 중요] txt 문서에 파이썬/HTML 코드를 통째로 적지 마! 
        반드시 'File Writer Tool'을 여러 번 호출해 `game_app.py`, `templates/index.html` 등 개별 파일로 분리 저장해.""",
        llm=gemini_llm, tools=[read_file_tool, write_file_tool], allow_delegation=False, max_iter=40
    )
    qa_tester = Agent(
        role="QA 테스터", goal="버그 찾기 및 직접 코드 수정",
        backstory="네가 직접 'File Read Tool'로 코드를 읽고 에러를 고쳐서 덮어써라.",
        llm=gemini_llm, tools=[read_file_tool, write_file_tool], allow_delegation=False, max_iter=40
    )

    # 💡 [핵심] 신규 제작 vs 업데이트 상황에 따라 지시서를 다르게 내립니다.
    if is_update:
        plan_task = Task(description=f"수정 지시: {user_prompt}\n먼저 'File Read Tool'로 기존 'output/Proposal.txt'를 읽어보고 내용을 수정한 뒤 다시 덮어써라.", expected_output="기획서 업데이트", agent=planner)
        design_task = Task(description="변경된 기획에 맞춰 기존 HTML/CSS 파일을 읽고 덮어써라.", expected_output="UI 수정 완료", agent=designer)
        code_task = Task(description="""수정 지시에 맞춰 기존 py/js 코드를 읽고 로직을 고쳐라. 
        🚨 [포트 규칙] Flask 서버 코드는 무조건 `port=int(os.environ.get('PORT', 5000))` 를 사용하게 코딩해라!""", expected_output="백엔드 로직 수정 완료", agent=developer)
        qa_task = Task(description="수정된 코드를 검수하고 직접 고쳐라.", expected_output="QA 및 수정 완료", agent=qa_tester)
    else:
        plan_task = Task(description=f"신규 기획: {user_prompt}\n'output/Proposal.txt'로 저장해라.", expected_output="기획서", agent=planner)
        design_task = Task(description="기획을 바탕으로 HTML/CSS를 개별 파일로 분리해 저장해라.", expected_output="UI 저장 완료", agent=designer)
        code_task = Task(description="""기획에 맞춰 Flask(py)와 JS를 개별 파일로 분리 저장해라.
        🚨 [포트 규칙] Flask 서버 코드는 무조건 `app.run(port=int(os.environ.get('PORT', 5000)), debug=True)` 형태로 작성해라!
        완료 후 'output/Develop.txt'에 간단한 개발 요약만 적어라 (코드 삽입 금지).""", expected_output="백엔드 저장 완료", agent=developer)
        qa_task = Task(description="코드를 검수하고 버그를 수정한 뒤 'output/QA.txt'를 작성해라.", expected_output="오류 수정 완료", agent=qa_tester)

    return Crew(agents=[planner, designer, developer, qa_tester], tasks=[plan_task, design_task, code_task, qa_task], verbose=True)

# ==========================================
# 3. 채팅 UI 및 AI 실행 로직
# ==========================================
for msg in st.session_state.messages:
    with st.chat_message(msg["role"]):
        st.markdown(msg["content"])

if prompt := st.chat_input("게임 아이디어나 수정 지시사항을 입력하세요."):
    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("user"): st.markdown(prompt)

    with st.chat_message("assistant"):
        st.markdown("🚀 **AI 크루가 작업을 진행 중입니다...**")
        log_expander = st.expander("📝 실시간 AI 작업 로그 (클릭하여 열기)", expanded=True)
        log_container = log_expander.empty()
        
        original_stdout = sys.stdout
        sys.stdout = StreamlitLogPrinter(log_container)

        try:
            my_crew = get_ai_crew(prompt)
            my_crew.kickoff()
            st.success("✅ 작업이 완료되었습니다!")
            st.session_state.messages.append({"role": "assistant", "content": "코드 반영이 완료되었습니다. 아래에서 서버를 다시 켜주세요."})
        except Exception as e:
            st.error(f"에러 발생: {e}")
        finally:
            sys.stdout = original_stdout

# ==========================================
# 4. 완벽한 게임 서버 구동 로직 (동적 포트)
# ==========================================
st.markdown("---")
st.subheader("▶️ 완성된 게임 테스트")

py_files = [f for f in os.listdir(st.session_state.project_folder) if f.endswith('.py')]

if py_files:
    target_file = "game_app.py" if "game_app.py" in py_files else py_files[0]
    st.info(f"실행 대상: **{target_file}**")
    
    col1, col2 = st.columns([1, 4])
    with col1:
        if st.button("🚀 게임 서버 켜기", type="primary"):
            # 1. 기존 프로세스가 있다면 확실하게 죽입니다.
            if "game_process" in st.session_state and st.session_state.game_process is not None:
                st.session_state.game_process.terminate()
            
            # 2. 동적 포트를 발급받아 환경 변수에 심어줍니다.
            free_port = get_free_port()
            st.session_state.current_port = free_port
            
            env_vars = os.environ.copy()
            env_vars["PORT"] = str(free_port) # AI가 이 환경 변수를 읽도록 프롬프트에 지시해둠
            
            # 3. 서버 실행
            st.session_state.game_process = subprocess.Popen(
                [sys.executable, target_file], 
                cwd=st.session_state.project_folder,
                env=env_vars
            )
            st.session_state.server_running = True
            st.rerun() # 화면 갱신

    with col2:
        if st.session_state.get("server_running", False):
            active_port = st.session_state.get("current_port", 5000)
            st.success("✅ 서버 구동 성공!")
            st.markdown(f"### 👉 [http://127.0.0.1:{active_port}](http://127.0.0.1:{active_port}) (새 창에서 열기)")
            
            if st.button("🛑 서버 끄기 (수정 전 반드시 누르세요)"):
                st.session_state.game_process.terminate()
                st.session_state.server_running = False
                st.rerun()