document.addEventListener('DOMContentLoaded', () => {
    const startGameBtn = document.getElementById('startGameBtn');
    const loadingIndicator = document.getElementById('loadingIndicator');
    const statusText = document.getElementById('statusText');

    if (startGameBtn) {
        startGameBtn.addEventListener('click', () => {
            // 1. 사용자 피드백 강화: 버튼 비활성화 및 로딩 인디케이터 표시
            startGameBtn.disabled = true;
            startGameBtn.textContent = '처리 중...';
            loadingIndicator.classList.remove('hidden');
            statusText.textContent = ''; // 이전 상태 메시지 초기화

            console.log("'게임 시작' 버튼 클릭됨. 씬 로딩을 시뮬레이션합니다.");

            // 2. 비동기 작업 시뮬레이션 (예: SceneManager.LoadSceneAsync)
            // 실제 게임에서는 씬 로딩, 서버 통신 등이 이 부분에 해당합니다.
            setTimeout(() => {
                // 3. 예외 처리 시뮬레이션 (50% 확률로 성공 또는 실패)
                const isSuccess = Math.random() > 0.5;

                if (isSuccess) {
                    // 성공 시나리오
                    console.log("씬 로딩 성공!");
                    loadingIndicator.classList.add('hidden');
                    statusText.style.color = '#a5d6a7'; // 성공 색상 (녹색 계열)
                    statusText.textContent = '성공! 다음 씬으로 안전하게 전환되었습니다.';
                } else {
                    // 실패 시나리오 (방어 코드 및 예외 처리)
                    console.error("오류 발생: 다음 씬을 찾을 수 없습니다. (Build Settings 확인 필요)");
                    loadingIndicator.classList.add('hidden');
                    statusText.style.color = '#ef9a9a'; // 실패 색상 (붉은 계열)
                    statusText.textContent = '오류: 씬 로드에 실패했습니다. 사용자에게 알림을 표시합니다.';
                }

                // 4. 작업 완료 후 버튼 상태 복구
                startGameBtn.disabled = false;
                startGameBtn.textContent = '게임 시작';

            }, 2500); // 2.5초 지연으로 로딩 과정 표현
        });
    }
});
