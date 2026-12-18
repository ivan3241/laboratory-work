// ЛР 12, вариант 11. Разворот динамического массива на месте.
#include <algorithm>
#include <iostream>
#include <new>

void reverseArray(int* data, int size) {
    // Только первые size / 2 пар: средний элемент остаётся на месте.
    for (int left = 0, right = size - 1; left < right; ++left, --right) {
        std::swap(data[left], data[right]);
    }
}

void print(const int* data, int size) {
    std::cout << '[';
    for (int i = 0; i < size; ++i) {
        if (i > 0) std::cout << ' ';
        std::cout << data[i];
    }
    std::cout << "]\n";
}

// Новый блок получает общий префикс. Исходный жив до конца копирования.
void resize(int*& data, int& size, int newSize) {
    // Для нулевой длины освобождаем память без нового выделения.
    int* next = newSize ? new int[newSize]{} : nullptr;
    for (int i = 0; i < std::min(size, newSize); ++i) next[i] = data[i];
    delete[] data;  // Старый блок больше не нужен.
    data = nullptr;
    data = next;
    size = newSize;
}

// Увеличиваем длину на один элемент и заполняем последнюю ячейку.
void push_back(int*& data, int& size, int value) {
    resize(data, size, size + 1);
    data[size - 1] = value;
}

// У пустого массива удалять нечего.
void pop_back(int*& data, int& size) {
    if (size > 0) resize(data, size, size - 1);
}

int main() {
    int size = 0;
    std::cout << "Размер (1..1000000): ";
    if (!(std::cin >> size) || size <= 0 || size > 1000000) {
        std::cerr << "Недопустимый размер.\n";
        return 1;
    }
    int* data = nullptr;
    int status = 0;
    try {
        // Один блок для исходного массива и его разворота.
        data = new int[size];
        std::cout << "Введите элементы: ";
        for (int i = 0; i < size; ++i) {
            if (!(std::cin >> data[i])) {
                std::cerr << "Ошибка ввода элемента.\n";
                status = 1;
                break;
            }
        }
        if (status == 0) {
            std::cout << "До разворота:    ";
            print(data, size);
            reverseArray(data, size);
            std::cout << "После разворота: ";
            print(data, size);

            // Перевыделение начинается только после разворота на месте.
            push_back(data, size, 42);
            std::cout << "После push_back(42): ";
            print(data, size);
            pop_back(data, size);
            std::cout << "После pop_back(): ";
            print(data, size);
            std::sort(data, data + size);
            std::cout << "После сортировки: ";
            print(data, size);
        }
    } catch (const std::bad_alloc&) {
        std::cerr << "Недостаточно памяти.\n";
        status = 1;
    }
    delete[] data;  // Освобождаем текущий блок и при ошибке.
    data = nullptr;
    return status;
}
