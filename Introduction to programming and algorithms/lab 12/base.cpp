// ЛР 12, вариант 11. Сумма элементов с индексами 0, 2, 4, ...
#include <iostream>
#include <new>

long long sumEvenPositions(const int* data, int size) {
    long long sum = 0;
    for (int i = 0; i < size; i += 2) {
        sum += data[i];  // Проверяется индекс, значение может быть нечётным.
    }
    return sum;
}

int main() {
    int size = 0;
    std::cout << "Размер (1..1000000): ";
    if (!(std::cin >> size) || size <= 0 || size > 1000000) {
        std::cerr << "Недопустимый размер.\n";
        return 1;
    }
    // При нехватке памяти new (std::nothrow) вернёт nullptr.
    int* data = new (std::nothrow) int[size];
    if (data == nullptr) {
        std::cerr << "Недостаточно памяти.\n";
        return 1;
    }

    bool valid = true;
    std::cout << "Введите элементы: ";
    for (int i = 0; i < size; ++i) {
        if (!(std::cin >> data[i])) {
            valid = false;
            break;
        }
    }
    if (valid) {
        std::cout << "Массив: [";
        for (int i = 0; i < size; ++i) {
            if (i) std::cout << ' ';
            std::cout << data[i];
        }
        std::cout << "]\n";
        std::cout << "Сумма на чётных индексах = "
                  << sumEvenPositions(data, size) << '\n';
    } else {
        std::cerr << "Ошибка ввода элемента.\n";
    }

    delete[] data;  // Освобождаем весь массив, в том числе при ошибке ввода.
    data = nullptr;
    return valid ? 0 : 1;
}
